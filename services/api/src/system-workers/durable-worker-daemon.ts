import { setTimeout as sleep } from "node:timers/promises";

export interface DurableWorkerBatchResult {
  readonly claimed: number;
  readonly published: number;
  readonly retried: number;
  readonly deadLettered: number;
}

export interface DurableWorkerBatchRunner {
  dispatchBatch(credential: string, limit: number): Promise<DurableWorkerBatchResult>;
}

export interface WorkerCredentialProvider {
  /** Return a freshly rotated, short-lived credential for each batch. */
  getCredential(): Promise<string>;
}

export interface DurableWorkerDaemonOptions {
  readonly batchSize: number;
  readonly idleDelayMs: number;
  readonly activeDelayMs: number;
  readonly maximumConsecutiveFailures: number;
  readonly maximumBackoffMs: number;
  readonly onBatch?: (result: DurableWorkerBatchResult) => void;
  readonly onFailure?: (consecutiveFailures: number) => void;
}

function boundedInteger(value: number, min: number, max: number, name: string): void {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`${name} must be an integer between ${min} and ${max}.`);
  }
}

/**
 * Long-running orchestration loop. Credentials are refreshed per batch so
 * short-lived worker identities are never stretched into daemon-long tokens.
 * The queue remains the transactional outbox: leases, retries and dead-letter
 * transitions are owned by OutboxRepository.
 */
export class DurableWorkerDaemon {
  constructor(
    private readonly runner: DurableWorkerBatchRunner,
    private readonly credentials: WorkerCredentialProvider,
    private readonly options: DurableWorkerDaemonOptions
  ) {
    boundedInteger(options.batchSize, 1, 100, "batchSize");
    boundedInteger(options.idleDelayMs, 250, 60_000, "idleDelayMs");
    boundedInteger(options.activeDelayMs, 0, 60_000, "activeDelayMs");
    boundedInteger(options.maximumConsecutiveFailures, 1, 100, "maximumConsecutiveFailures");
    boundedInteger(options.maximumBackoffMs, 1_000, 300_000, "maximumBackoffMs");
  }

  async run(signal: AbortSignal): Promise<void> {
    let consecutiveFailures = 0;
    while (!signal.aborted) {
      try {
        const credential = await this.credentials.getCredential();
        // A credential lookup may complete after SIGTERM/SIGINT. Do not start
        // another queue claim once shutdown has been requested.
        if (signal.aborted) return;
        if (typeof credential !== "string" || !credential || credential !== credential.trim() || credential.length > 8192) {
          throw new Error("The worker credential provider returned an invalid credential.");
        }
        const result = await this.runner.dispatchBatch(credential, this.options.batchSize);
        consecutiveFailures = 0;
        this.options.onBatch?.(result);
        const delay = result.claimed === 0 ? this.options.idleDelayMs : this.options.activeDelayMs;
        if (delay > 0) await sleep(delay, undefined, { signal });
      } catch (error) {
        if (signal.aborted || (error instanceof Error && error.name === "AbortError")) return;
        consecutiveFailures += 1;
        this.options.onFailure?.(consecutiveFailures);
        if (consecutiveFailures >= this.options.maximumConsecutiveFailures) throw error;
        const exponential = Math.min(this.options.maximumBackoffMs, 1_000 * (2 ** Math.min(consecutiveFailures - 1, 12)));
        const jittered = Math.floor(exponential * (0.8 + Math.random() * 0.4));
        await sleep(jittered, undefined, { signal }).catch((sleepError: unknown) => {
          if (!(sleepError instanceof Error) || sleepError.name !== "AbortError") throw sleepError;
        });
      }
    }
  }
}
