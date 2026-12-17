import { Inject, Injectable, ServiceUnavailableException } from "@nestjs/common";
import { AGENT_MODEL_PROVIDER, AgentModelDeltaHandler, AgentModelProvider, AgentModelRequest, AgentModelResult } from "./agent-model.types";

export type AgentModelCircuitState = "closed" | "open" | "half-open";

export interface AgentModelCircuitStatus {
  readonly state: AgentModelCircuitState;
  readonly consecutiveFailures: number;
  readonly retryAfterMs: number;
}

function boundedEnvironmentInteger(name: string, fallback: number, minimum: number, maximum: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === "") return fallback;
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < minimum || value > maximum) {
    throw new Error(`${name} must be an integer between ${minimum} and ${maximum}.`);
  }
  return value;
}

@Injectable()
export class AgentModelGateway {
  private readonly failureThreshold: number;
  private readonly resetTimeoutMs: number;
  private consecutiveFailures = 0;
  private openedUntil = 0;
  private halfOpenInFlight = false;

  constructor(@Inject(AGENT_MODEL_PROVIDER) private readonly provider: AgentModelProvider) {
    this.failureThreshold = boundedEnvironmentInteger("ULMS_AGENT_CIRCUIT_FAILURE_THRESHOLD", 3, 1, 10);
    this.resetTimeoutMs = boundedEnvironmentInteger("ULMS_AGENT_CIRCUIT_RESET_TIMEOUT_MS", 30_000, 1_000, 300_000);
  }

  get isConfigured(): boolean {
    return this.provider.isConfigured();
  }

  get circuitStatus(): AgentModelCircuitStatus {
    const state: AgentModelCircuitState = this.openedUntil === 0
      ? "closed"
      : Date.now() < this.openedUntil ? "open" : "half-open";
    return Object.freeze({
      state,
      consecutiveFailures: this.consecutiveFailures,
      retryAfterMs: state === "open" ? Math.max(0, this.openedUntil - Date.now()) : 0
    });
  }

  generate(request: AgentModelRequest): Promise<AgentModelResult> {
    if (!this.provider.isConfigured()) {
      throw new ServiceUnavailableException("The ULMS agent model gateway is not configured.");
    }
    return this.invoke(request, () => this.provider.generate(request));
  }

  async generateStream(request: AgentModelRequest, onDelta: AgentModelDeltaHandler): Promise<AgentModelResult> {
    let deltaHandlerFailed = false;
    const deliverDelta: AgentModelDeltaHandler = async delta => {
      try {
        await onDelta(delta);
      } catch (error) {
        deltaHandlerFailed = true;
        throw error;
      }
    };
    return this.invoke(request, async () => {
      if (this.provider.generateStream) return this.provider.generateStream(request, deliverDelta);
      const result = await this.provider.generate(request);
      if (result.content) await deliverDelta(result.content);
      return result;
    }, error => !deltaHandlerFailed && error instanceof Error);
  }

  private async invoke<T>(
    request: AgentModelRequest,
    operation: () => Promise<T>,
    countsAsProviderFailure: (error: unknown) => boolean = error => error instanceof Error
  ): Promise<T> {
    if (!this.provider.isConfigured()) {
      throw new ServiceUnavailableException("The ULMS agent model gateway is not configured.");
    }

    let isProbe = false;
    if (this.openedUntil > 0) {
      if (Date.now() < this.openedUntil || this.halfOpenInFlight) {
        throw new ServiceUnavailableException("The ULMS agent model provider is temporarily unavailable.");
      }
      this.halfOpenInFlight = true;
      isProbe = true;
    }

    try {
      const result = await operation();
      this.consecutiveFailures = 0;
      this.openedUntil = 0;
      return result;
    } catch (error) {
      if (!request.signal?.aborted && countsAsProviderFailure(error)) {
        this.consecutiveFailures += 1;
        if (this.consecutiveFailures >= this.failureThreshold) {
          this.openedUntil = Date.now() + this.resetTimeoutMs;
        }
      }
      throw error;
    } finally {
      if (isProbe) this.halfOpenInFlight = false;
    }
  }
}
