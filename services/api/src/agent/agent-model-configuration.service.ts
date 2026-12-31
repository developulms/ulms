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

/** Implemented by the MAC control plane; secrets are resolved server-side. */
export interface MacAgentConfigurationResolver {
  getApprovedAgentConfiguration(): AgentModelProviderConfiguration | null;
}

export const MAC_AGENT_CONFIGURATION_RESOLVER = Symbol("MAC_AGENT_CONFIGURATION_RESOLVER");

const PROCESS_CONFIGURATION_KEYS = [
  "ULMS_AGENT_ENABLED", "ULMS_AGENT_PROVIDER", "ULMS_AGENT_BASE_URL",
  "ULMS_AGENT_API_KEY", "ULMS_AGENT_MODEL", "ULMS_AGENT_TIMEOUT_MS",
  "ULMS_AGENT_MAX_OUTPUT_TOKENS"
] as const;

function requiredString(value: unknown, label: string, maximum: number): string {
  const normalized = typeof value === "string" ? value.trim() : "";
  if (!normalized || normalized.length > maximum || /[\u0000-\u001f\u007f]/.test(normalized)) {
    throw new Error(`ULMS AI configuration requires a valid ${label}.`);
  }
  return normalized;
}

function validateConfiguration(value: AgentModelProviderConfiguration): AgentModelProviderConfiguration {
  if (!value || value.provider !== "openai-compatible") {
    throw new Error("ULMS AI configuration specifies an unsupported provider.");
  }
  const baseUrl = requiredString(value.baseUrl, "HTTPS base URL", 2048);
  let parsed: URL;
  try { parsed = new URL(baseUrl); }
  catch { throw new Error("ULMS AI provider base URL must be a valid HTTPS URL."); }
  if (parsed.protocol !== "https:" || parsed.username || parsed.password || parsed.search || parsed.hash) {
    throw new Error("ULMS AI provider base URL must use HTTPS and must not contain credentials, query or fragment data.");
  }
  const apiKey = requiredString(value.apiKey, "provider credential", 8192);
  const model = requiredString(value.model, "model identifier", 128);
  if (!Number.isSafeInteger(value.timeoutMs) || value.timeoutMs < 1000 || value.timeoutMs > 120000) {
    throw new Error("ULMS_AGENT_TIMEOUT_MS (AI provider timeout) must be an integer between 1000 and 120000.");
  }
  if (!Number.isSafeInteger(value.maxOutputTokens) || value.maxOutputTokens < 1 || value.maxOutputTokens > 8192) {
    throw new Error("ULMS_AGENT_MAX_OUTPUT_TOKENS must be an integer between 1 and 8192.");
  }
  return Object.freeze({
    provider: "openai-compatible",
    baseUrl: parsed.toString().replace(/\/$/, ""),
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

  onModuleInit(): void { void this.current; }

  /**
   * Explicit process configuration is authoritative as a complete source.
   * If no ULMS_AGENT_* setting exists, use the approved MAC snapshot.
   * Partial/invalid process configuration fails closed and never falls back.
   */
  get current(): AgentModelProviderConfiguration | null {
    const processConfigurationPresent = PROCESS_CONFIGURATION_KEYS.some(
      key => process.env[key] !== undefined
    );
    if (processConfigurationPresent) {
      const enabled = process.env.ULMS_AGENT_ENABLED;
      if (enabled !== "true" && enabled !== "false") {
        throw new Error("ULMS_AGENT_ENABLED must be explicitly set to true or false when ULMS_AGENT_* settings are supplied.");
      }
      if (enabled === "false") return null;
      const provider = requiredString(process.env.ULMS_AGENT_PROVIDER, "provider", 64);
      if (provider !== "openai-compatible") {
        throw new Error("ULMS_AGENT_PROVIDER must be openai-compatible when AI execution is enabled.");
      }
      return validateConfiguration({
        provider: "openai-compatible",
        baseUrl: requiredString(process.env.ULMS_AGENT_BASE_URL, "HTTPS base URL", 2048),
        apiKey: requiredString(process.env.ULMS_AGENT_API_KEY, "provider API key", 8192),
        model: requiredString(process.env.ULMS_AGENT_MODEL, "model identifier", 128),
        timeoutMs: Number(process.env.ULMS_AGENT_TIMEOUT_MS ?? 30000),
        maxOutputTokens: Number(process.env.ULMS_AGENT_MAX_OUTPUT_TOKENS ?? 2048)
      });
    }
    const approved = this.macResolver?.getApprovedAgentConfiguration() ?? null;
    return approved ? validateConfiguration(approved) : null;
  }
}
