const IDENTIFIER = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+){0,7}$/;
const SEMVER = /^(0|[1-9]\\d*)\\.(0|[1-9]\\d*)\\.(0|[1-9]\\d*)$/;
const AUTH_MODES = new Set([
  "oauth2-client-credentials",
  "oauth2-authorization-code",
  "signed-webhook",
  "api-key-reference",
  "mutual-tls"
]);
const CAPABILITY = /^[a-z][a-z0-9]*(?:[._:-][a-z0-9]+){0,7}$/;

function plainRecord(value: unknown): value is Record<string, any> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
function boundedText(value: unknown, maximum: number): value is string {
  return typeof value === "string" && value.trim().length > 0 &&
    value.trim().length <= maximum && !/[\\u0000-\\u001f\\u007f]/.test(value);
}
function httpsEndpoint(value: unknown): value is string {
  if (!boundedText(value, 2048)) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password &&
      !url.search && !url.hash && (url.href === value || url.href === `${value}/`);
  } catch {
    return false;
  }
}

/**
 * Defines an immutable, versioned provider adapter contract.
 *
 * This policy deliberately does not instantiate a connector, store credentials,
 * grant tenant access, or perform network requests. Those operations must be
 * supplied by a separately reviewed provider implementation.
 */
export function defineProviderAdapter(input: unknown) {
  if (!plainRecord(input)) throw new TypeError("Provider adapter must be a plain object.");
  const allowed = new Set([
    "adapterId", "version", "displayName", "baseUrl", "authMode",
    "secretReference", "capabilities", "tenantIsolation",
    "idempotency", "retryPolicy"
  ]);
  if (Object.keys(input).some(key => !allowed.has(key))) {
    throw new TypeError("Provider adapter contains unsupported fields.");
  }
  if (!boundedText(input.adapterId, 80) || !IDENTIFIER.test(input.adapterId)) {
    throw new TypeError("A stable provider adapter identifier is required.");
  }
  if (typeof input.version !== "string" || !SEMVER.test(input.version)) {
    throw new TypeError("Provider adapter version must use semantic versioning.");
  }
  if (!boundedText(input.displayName, 120)) {
    throw new TypeError("A provider display name is required.");
  }
  if (!httpsEndpoint(input.baseUrl)) {
    throw new TypeError("Provider baseUrl must be canonical HTTPS without credentials, query or fragment.");
  }
  if (typeof input.authMode !== "string" || !AUTH_MODES.has(input.authMode)) {
    throw new TypeError("Provider authentication mode is unsupported.");
  }
  if (!boundedText(input.secretReference, 240) ||
      !/^secret:\/\/[a-zA-Z0-9][a-zA-Z0-9._/-]*$/.test(input.secretReference) ||
      input.secretReference.includes("..")) {
    throw new TypeError("A secret-store reference is required; secret material must never be embedded.");
  }
  if (!Array.isArray(input.capabilities) || input.capabilities.length === 0 ||
      input.capabilities.length > 32 ||
      input.capabilities.some((capability: unknown) =>
        typeof capability !== "string" || !CAPABILITY.test(capability)) ||
      new Set(input.capabilities).size !== input.capabilities.length) {
    throw new TypeError("One to thirty-two unique provider capabilities are required.");
  }
  if (input.tenantIsolation !== "tenant-scoped") {
    throw new TypeError("Provider adapters must explicitly enforce tenant-scoped isolation.");
  }
  if (!plainRecord(input.idempotency) ||
      Object.keys(input.idempotency).some(key => !["requiredForMutations", "keyHeader"].includes(key)) ||
      input.idempotency.requiredForMutations !== true ||
      !boundedText(input.idempotency.keyHeader, 80) ||
      !/^x-[a-z0-9-]+$/.test(input.idempotency.keyHeader)) {
    throw new TypeError("Provider mutations must declare an explicit idempotency key header.");
  }
  if (!plainRecord(input.retryPolicy) ||
      Object.keys(input.retryPolicy).some(key => !["maxAttempts", "initialDelayMs", "maxDelayMs"].includes(key)) ||
      !Number.isSafeInteger(input.retryPolicy.maxAttempts) ||
      input.retryPolicy.maxAttempts < 1 || input.retryPolicy.maxAttempts > 10 ||
      !Number.isSafeInteger(input.retryPolicy.initialDelayMs) ||
      input.retryPolicy.initialDelayMs < 100 || input.retryPolicy.initialDelayMs > 60_000 ||
      !Number.isSafeInteger(input.retryPolicy.maxDelayMs) ||
      input.retryPolicy.maxDelayMs < input.retryPolicy.initialDelayMs ||
      input.retryPolicy.maxDelayMs > 900_000) {
    throw new TypeError("Provider retry policy must use bounded attempts and backoff delays.");
  }

  return Object.freeze({
    schemaVersion: 1,
    adapterId: input.adapterId,
    version: input.version,
    displayName: input.displayName,
    baseUrl: input.baseUrl,
    authMode: input.authMode,
    secretReference: input.secretReference,
    capabilities: Object.freeze([...input.capabilities]),
    tenantIsolation: "tenant-scoped" as const,
    idempotency: Object.freeze({
      requiredForMutations: true as const,
      keyHeader: input.idempotency.keyHeader
    }),
    retryPolicy: Object.freeze({
      maxAttempts: input.retryPolicy.maxAttempts,
      initialDelayMs: input.retryPolicy.initialDelayMs,
      maxDelayMs: input.retryPolicy.maxDelayMs
    })
  });
}
