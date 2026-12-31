const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const SECRET_REFERENCE = /^secret:\/\/[A-Za-z0-9][A-Za-z0-9._/-]*$/;\n\nfunction validSecretReference(value: unknown): value is string {\n  if (typeof value !== "string" || value.length > 512 || !SECRET_REFERENCE.test(value)) return false;\n  const path = value.slice("secret://".length).split("/");\n  return path.length >= 2 && path.every(segment => segment.length > 0 && segment !== "." && segment !== "..");\n}
const ENVIRONMENTS = new Set(["development", "preview", "production"]);
const FIELDS = new Set([
  "environment", "provider", "baseUrl", "secretReference", "model",
  "timeoutMs", "maxOutputTokens", "actorId", "approverId", "approvedAt", "requestedAt"
]);

function snapshot(input: unknown): Record<string, unknown> {
  try {
    if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error();
    const prototype = Object.getPrototypeOf(input);
    if (prototype !== Object.prototype && prototype !== null) throw new Error();
    const keys = Reflect.ownKeys(input);
    if (keys.some(key => typeof key !== "string" || !FIELDS.has(key))) throw new Error();
    const result: Record<string, unknown> = Object.create(null);
    for (const key of keys as string[]) {
      const descriptor = Object.getOwnPropertyDescriptor(input, key);
      if (!descriptor || descriptor.enumerable !== true || !Object.prototype.hasOwnProperty.call(descriptor, "value")) throw new Error();
      result[key] = descriptor.value;
    }
    return result;
  } catch {
    throw new TypeError("AI provider configuration must contain only supported own data fields.");
  }
}

function canonicalTimestamp(value: unknown): value is string {
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) return false;
  try { return new Date(value).toISOString() === value; } catch { return false; }
}

/**
 * Validates a MAC-managed AI provider configuration intent.
 * Credentials are represented only by a secret-manager reference; secret
 * material is never accepted, persisted, or returned by this policy.
 */
export function createAiProviderConfiguration(input: unknown, now: Date = new Date()) {
  const value = snapshot(input);
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) throw new TypeError("A valid policy clock is required.");
  if (typeof value.environment !== "string" || !ENVIRONMENTS.has(value.environment)) throw new TypeError("AI provider environment is invalid.");
  if (value.provider !== "openai-compatible") throw new TypeError("AI provider is not supported.");
  if (typeof value.baseUrl !== "string" || value.baseUrl.length > 2048) throw new TypeError("AI provider HTTPS endpoint is required.");
  let endpoint: URL;
  try { endpoint = new URL(value.baseUrl); } catch { throw new TypeError("AI provider HTTPS endpoint is invalid."); }
  if (endpoint.protocol !== "https:" || endpoint.username || endpoint.password || endpoint.search || endpoint.hash) {
    throw new TypeError("AI provider endpoint must use HTTPS without embedded credentials, query or fragment.");
  }
  if (!validSecretReference(value.secretReference)) {
    throw new TypeError("AI provider credentials must use a valid secret-manager reference.");
  }
  if (typeof value.model !== "string" || value.model.trim() !== value.model || value.model.length < 1 || value.model.length > 128 ||
      /[\u0000-\u001f\u007f]/.test(value.model)) throw new TypeError("AI model identifier is invalid.");
  if (!Number.isSafeInteger(value.timeoutMs) || (value.timeoutMs as number) < 1000 || (value.timeoutMs as number) > 120000) {
    throw new TypeError("AI provider timeout must be between 1000 and 120000 milliseconds.");
  }
  if (!Number.isSafeInteger(value.maxOutputTokens) || (value.maxOutputTokens as number) < 1 || (value.maxOutputTokens as number) > 8192) {
    throw new TypeError("AI provider output-token limit must be between 1 and 8192.");
  }
  if (typeof value.actorId !== "string" || !ID.test(value.actorId)) throw new TypeError("A valid MAC actor identity is required.");
  if (!canonicalTimestamp(value.requestedAt) || Date.parse(value.requestedAt) > now.getTime() + 300000) {
    throw new TypeError("AI provider configuration request time is invalid.");
  }
  if (value.environment === "production") {
    if (typeof value.approverId !== "string" || !ID.test(value.approverId) || value.approverId === value.actorId ||
        !canonicalTimestamp(value.approvedAt) || Date.parse(value.approvedAt) < Date.parse(value.requestedAt) ||
        Date.parse(value.approvedAt) > now.getTime()) {
      throw new TypeError("Production AI provider configuration requires prior independent approval.");
    }
  } else if (value.approverId !== undefined || value.approvedAt !== undefined) {
    throw new TypeError("Non-production AI provider configuration must not carry production approval claims.");
  }

  return Object.freeze({
    environment: value.environment as "development" | "preview" | "production",
    provider: "openai-compatible" as const,
    baseUrl: endpoint.toString().replace(/\/$/, ""),
    secretReference: value.secretReference,
    model: value.model,
    timeoutMs: value.timeoutMs as number,
    maxOutputTokens: value.maxOutputTokens as number,
    actorId: value.actorId,
    ...(value.approverId === undefined ? {} : { approverId: value.approverId as string }),
    ...(value.approvedAt === undefined ? {} : { approvedAt: value.approvedAt as string }),
    requestedAt: value.requestedAt
  });
}
