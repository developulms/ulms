import { Injectable, OnModuleInit } from "@nestjs/common";

export interface AgentModelProviderConfiguration {
  readonly provider: "openai-compatible";
  readonly baseUrl: string;
  readonly apiKey: string;
  readonly model: string;
  readonly timeoutMs: number;
  readonly maxOutputTokens: number;
}

function requiredString(value: string | undefined, label: string, maximum: number): string {
  const normalized = value?.trim();
  if (!normalized || normalized.length > maximum || /[\u0000-\u001f\u007f]/.test(normalized)) {
    throw new Error(`ULMS agent provider configuration requires a valid ${label}.`);
  }
  return normalized;
}

@Injectable()
export class AgentModelConfigurationService implements OnModuleInit {
  onModuleInit(): void {
    // Validate enabled provider settings during startup; disabled remains safe.
    void this.current;
  }

  get current(): AgentModelProviderConfiguration | null {
    // The literal opt-in is the sole activation switch. Once enabled, every
    // provider setting is mandatory so a typo cannot silently disable the agent.
    if (process.env.ULMS_AGENT_ENABLED !== "true") return null;

    const provider = requiredString(process.env.ULMS_AGENT_PROVIDER, "provider", 64);
    if (provider !== "openai-compatible") {
      throw new Error("ULMS_AGENT_PROVIDER must be openai-compatible when agent execution is enabled.");
    }

    const baseUrl = requiredString(process.env.ULMS_AGENT_BASE_URL, "HTTPS base URL", 2048);
    let parsed: URL;
    try { parsed = new URL(baseUrl); }
    catch { throw new Error("ULMS_AGENT_BASE_URL must be a valid HTTPS URL."); }
    if (parsed.protocol !== "https:" || parsed.username || parsed.password || parsed.search || parsed.hash) {
      throw new Error("ULMS_AGENT_BASE_URL must use HTTPS and must not contain credentials, query or fragment data.");
    }

    const apiKey = requiredString(process.env.ULMS_AGENT_API_KEY, "API key", 8192);
    const model = requiredString(process.env.ULMS_AGENT_MODEL, "model identifier", 128);
    const timeoutMs = Number(process.env.ULMS_AGENT_TIMEOUT_MS ?? 30000);
    const maxOutputTokens = Number(process.env.ULMS_AGENT_MAX_OUTPUT_TOKENS ?? 2048);
    if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1000 || timeoutMs > 120000) {
      throw new Error("ULMS_AGENT_TIMEOUT_MS must be an integer between 1000 and 120000.");
    }
    if (!Number.isSafeInteger(maxOutputTokens) || maxOutputTokens < 1 || maxOutputTokens > 8192) {
      throw new Error("ULMS_AGENT_MAX_OUTPUT_TOKENS must be an integer between 1 and 8192.");
    }

    return Object.freeze({
      provider: "openai-compatible",
      baseUrl: parsed.toString().replace(/\/$/, ""),
      apiKey,
      model,
      timeoutMs,
      maxOutputTokens
    });
  }
}
