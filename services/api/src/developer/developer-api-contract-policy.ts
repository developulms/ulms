const METHODS = new Set(["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"]);
const IDENTIFIER = /^[a-z][a-z0-9]*(?:[._-][a-z0-9]+){0,7}$/;
const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const SCOPE = /^[a-z][a-z0-9]*(?:[._:-][a-z0-9]+){0,7}$/;
const ROUTE = /^\/api\/v(0|[1-9]\d*)\/[a-zA-Z0-9._~:-]+(?:\/[a-zA-Z0-9._~:-]+|\/\{[a-zA-Z][a-zA-Z0-9]*\})*$/;
const STATUSES = new Set(["active", "deprecated", "sunset"]);

function record(value: unknown): value is Record<string, any> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}
function boundedText(value: unknown, max: number): value is string {
  return typeof value === "string" && value.trim().length > 0 &&
    value.trim().length <= max && !/[\u0000-\u001f\u007f]/.test(value);
}
function instant(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value)) return false;
  const ms = Date.parse(value);
  return Number.isFinite(ms) && new Date(ms).toISOString().replace(/\.000Z$/, "Z") === value.replace(/\.000Z$/, "Z");
}

/**
 * Validates a published API contract description. This is a domain policy,
 * not a gateway, credential issuer, authorization engine or rate limiter.
 */
export function createDeveloperApiContract(input: unknown) {
  if (!record(input)) throw new TypeError("API contract must be a plain object.");
  const allowed = new Set([
    "contractId", "version", "method", "route", "requiredScopes",
    "rateLimit", "requestSchemaRef", "responseSchemaRef", "status",
    "deprecatedAt", "sunsetAt", "idempotencyRequired"
  ]);
  if (Object.keys(input).some(key => !allowed.has(key))) {
    throw new TypeError("API contract contains unsupported fields.");
  }
  if (!boundedText(input.contractId, 80) || !IDENTIFIER.test(input.contractId)) {
    throw new TypeError("A valid stable contract identifier is required.");
  }
  if (typeof input.version !== "string" || !SEMVER.test(input.version)) {
    throw new TypeError("API contract version must use semantic versioning.");
  }
  if (typeof input.method !== "string" || !METHODS.has(input.method)) {
    throw new TypeError("HTTP method is unsupported.");
  }
  if (typeof input.route !== "string" || !ROUTE.test(input.route) ||
      Number(input.route.match(/^\/api\/v(\d+)/)?.[1]) !== Number(input.version.split(".")[0])) {
    throw new TypeError("Route must use the matching /api/v{major}/ version prefix.");
  }
  if (!Array.isArray(input.requiredScopes) || input.requiredScopes.length === 0 ||
      input.requiredScopes.length > 20 ||
      input.requiredScopes.some(scope => typeof scope !== "string" || !SCOPE.test(scope)) ||
      new Set(input.requiredScopes).size !== input.requiredScopes.length) {
    throw new TypeError("One to twenty unique authorization scopes are required.");
  }
  if (!record(input.rateLimit) ||
      Object.keys(input.rateLimit).some(key => !["requests", "windowSeconds"].includes(key)) ||
      !Number.isSafeInteger(input.rateLimit.requests) || input.rateLimit.requests < 1 || input.rateLimit.requests > 100000 ||
      !Number.isSafeInteger(input.rateLimit.windowSeconds) || input.rateLimit.windowSeconds < 1 || input.rateLimit.windowSeconds > 86400) {
    throw new TypeError("Rate limit must define bounded positive requests and windowSeconds.");
  }
  if (!boundedText(input.requestSchemaRef, 200) || !/^[A-Za-z0-9][A-Za-z0-9._:/#-]*$/.test(input.requestSchemaRef) ||
      !boundedText(input.responseSchemaRef, 200) || !/^[A-Za-z0-9][A-Za-z0-9._:/#-]*$/.test(input.responseSchemaRef)) {
    throw new TypeError("Request and response schema references are required and must be safe identifiers.");
  }
  if (!STATUSES.has(input.status)) throw new TypeError("API contract lifecycle status is invalid.");
  if (typeof input.idempotencyRequired !== "boolean") throw new TypeError("idempotencyRequired must be explicit.");
  if (["POST", "PUT", "PATCH", "DELETE"].includes(input.method) && input.idempotencyRequired !== true) {
    throw new TypeError("Mutating API contracts must require idempotency.");
  }
  if (input.status === "active" && (input.deprecatedAt !== undefined || input.sunsetAt !== undefined)) {
    throw new TypeError("Active contracts cannot have deprecation or sunset timestamps.");
  }
  if (input.status !== "active" && !instant(input.deprecatedAt)) {
    throw new TypeError("Deprecated and sunset contracts require a valid deprecatedAt timestamp.");
  }
  if (input.status === "deprecated" && input.sunsetAt !== undefined && !instant(input.sunsetAt)) {
    throw new TypeError("sunsetAt must be a valid UTC timestamp.");
  }
  if (input.status === "sunset" && !instant(input.sunsetAt)) {
    throw new TypeError("Sunset contracts require a valid sunsetAt timestamp.");
  }
  if (input.sunsetAt !== undefined && Date.parse(input.sunsetAt) <= Date.parse(input.deprecatedAt)) {
    throw new TypeError("sunsetAt must be later than deprecatedAt.");
  }
  const contract: Record<string, any> = {
    schemaVersion: 1,
    contractId: input.contractId,
    version: input.version,
    method: input.method,
    route: input.route,
    requiredScopes: Object.freeze([...input.requiredScopes]),
    rateLimit: Object.freeze({ requests: input.rateLimit.requests, windowSeconds: input.rateLimit.windowSeconds }),
    requestSchemaRef: input.requestSchemaRef,
    responseSchemaRef: input.responseSchemaRef,
    status: input.status,
    idempotencyRequired: input.idempotencyRequired
  };
  if (input.deprecatedAt !== undefined) contract.deprecatedAt = new Date(input.deprecatedAt).toISOString();
  if (input.sunsetAt !== undefined) contract.sunsetAt = new Date(input.sunsetAt).toISOString();
  return Object.freeze(contract);
}
