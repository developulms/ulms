import { Inject, Injectable, OnModuleInit, Optional } from "@nestjs/common";

export interface AgentModelProviderConfiguration {
  readonly provider: "openai-compatible";
  readonly baseUrl: string;
  /** Resolved server-side secret. Never persist or return this object from a MAC API. */
  readonly apiKey: string;
  readonly model: string;
  readonly timeoutMs: number;
  readonly maxOutputTokens: number;
  /** Immutable MAC configuration version that produced this snapshot. */
  readonly version?: string;
}

/**
 * Implemented by the MAC control plane. Implementations must return only the
 * currently approved version for this service/environment and resolve secrets
 * server-side. They must fail closed on missing, stale or unapproved versions.
 */
export interface MacAgentConfigurationResolver {
  getApprovedAgentConfiguration(): AgentModelProviderConfiguration | null;
}

export const MAC_AGENT_CONFIGURATION_RESOLVER = Symbol("MAC_AGENT_CONFIGURATION_RESOLVER");

function requiredString(value: unknown, label: string, maximum: number): string {
  const normalized = typeof value === "string" ? value.trim() : "";
  if (!normalized || normalized.length > maximum || /[\\u0000-\\u001f\\u007f]/.test(normalized)) {
    throw new Error(`MAC AI provider configuration requires a valid ${label}.`);
  }
  return normalized;
}

function validateConfiguration(value: AgentModelProviderConfiguration): AgentModelProviderConfiguration {
  if (!value || value.provider !== "openai-compatible") {
    throw new Error("MAC AI provider configuration specifies an unsupported provider.");
  }
  const baseUrl = requiredString(value.baseUrl, "HTTPS base URL", 2048);
  let parsed: URL;
  try { parsed = new URL(baseUrl); }
  catch { throw new Error("MAC AI provider base URL must be a valid HTTPS URL."); }
  if (parsed.protocol !== "https:" || parsed.username || parsed.password || parsed.search || parsed.hash) {
    throw new Error("MAC AI provider base URL must use HTTPS and must not contain credentials, query or fragment data.");
  }
  const apiKey = requiredString(value.apiKey, "resolved provider credential", 8192);
  const model = requiredString(value.model, "model identifier", 128);
  if (!Number.isSafeInteger(value.timeoutMs) || value.timeoutMs < 1000 || value.timeoutMs > 120000) {
    throw new Error("MAC AI provider timeout must be an integer between 1000 and 120000.");
  }
  if (!Number.isSafeInteger(value.maxOutputTokens) || value.maxOutputTokens < 1 || value.maxOutputTokens > 8192) {
    throw new Error("MAC AI provider output-token limit must be an integer between 1 and 8192.");
  }
  return Object.freeze({
    provider: "openai-compatible",
    baseUrl: parsed.toString().replace(/\\/$/, ""),
    apiKey,
    model,
    timeoutMs: value.timeoutMs,
    maxOutputTokens: value.maxOutputTokens,
    ...(value.version ? { version: requiredString(value.version, "configuration version", 128) } : {})
  });
}

@Injectable()
export class AgentModelConfigurationService implements OnModuleInit {
  constructor(
    @Optional() @Inject(MAC_AGENT_CONFIGURATION_RESOLVER)
    private readonly macResolver?: MacAgentConfigurationResolver
  ) {}

  onModuleInit(): void {
    // Validate a supplied MAC snapshot at startup. No MAC configuration means
    // the provider remains disabled; production never falls back to process env.
    void this.current;
  }

  get current(): AgentModelProviderConfiguration | null {
    if (this.macResolver) {
      const approved = this.macResolver.getApprovedAgentConfiguration();
      return approved ? validateConfiguration(approved) : null;
    }

    // Explicit local-only escape hatch for developer workstations. This cannot
    // be enabled in production and is not a deployment configuration surface.
    if (process.env.NODE_ENV === "production" || process.env.ULMS_AGENT_LOCAL_DEVELOPMENT !== "true") {
      return null;
    }
    if (process.env.ULMS_AGENT_ENABLED !== "true") return null;

    const provider = requiredString(process.env.ULMS_AGENT_PROVIDER, "local provider", 64);
    if (provider !== "openai-compatible") {
      throw new Error("Local ULMS agent provider must be openai-compatible.");
    }
    const baseUrl = requiredString(process.env.ULMS_AGENT_BASE_URL, "local HTTPS base URL", 2048);
    let parsed: URL;
    try { parsed = new URL(baseUrl); }
    catch { throw new Error("Local ULMS agent base URL must be a valid HTTPS URL."); }
    if (parsed.protocol !== "https:" || parsed.username || parsed.password || parsed.search || parsed.hash) {
      throw new Error("Local ULMS agent base URL must use HTTPS and must not contain credentials, query or fragment data.");
    }
    const apiKey = requiredString(process.env.ULMS_AGENT_API_KEY, "local provider API key", 8192);
    const model = requiredString(process.env.ULMS_AGENT_MODEL, "local model identifier", 128);
    const timeoutMs = Number(process.env.ULMS_AGENT_TIMEOUT_MS ?? 30000);
    const maxOutputTokens = Number(process.env.ULMS_AGENT_MAX_OUTPUT_TOKENS ?? 2048);
    return validateConfiguration({ provider: "openai-compatible", baseUrl, apiKey, model, timeoutMs, maxOutputTokens });
  }
}
