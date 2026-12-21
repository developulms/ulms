const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const EXTENSION_ID = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const SHA256 = /^[a-f0-9]{64}$/;
const API_CHANNELS = new Set(["stable", "beta", "preview"]);
const RUNTIMES = new Set(["browser", "node", "webworker"]);
const STATUSES = new Set(["draft", "approved", "active", "suspended", "retired"]);
const CAPABILITIES = new Set([
  "course.read",
  "course.content.write",
  "assessment.read",
  "assessment.create",
  "grade.read",
  "grade.write",
  "student.profile.read",
  "library.resource.read",
  "notice.publish",
  "report.read"
]);

function record(value: unknown): value is Record<string, any> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}
function exactKeys(value: Record<string, any>, allowed: string[]): boolean {
  return Object.keys(value).every(key => allowed.includes(key));
}
function semver(value: unknown): value is string {
  return typeof value === "string" && /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(value);
}
function instant(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value)) return false;
  const ms = Date.parse(value);
  return Number.isFinite(ms) && new Date(ms).toISOString().replace(/\.000Z$/, "Z") === value.replace(/\.000Z$/, "Z");
}
function safeReference(value: unknown, scheme: "attestation" | "sbom"): value is string {
  return typeof value === "string" && new RegExp("^" + scheme + "://[A-Za-z0-9][A-Za-z0-9._/-]{0,190}$").test(value) && !value.includes("..");
}
function invalid(reason: string) {
  return Object.freeze({ allowed: false as const, reason });
}

export interface ExtensionManifestInput {
  readonly extensionId: string;
  readonly version: string;
  readonly publisherId: string;
  readonly scope: { readonly kind: "platform"; readonly tenantId: null } | { readonly kind: "tenant"; readonly tenantId: string };
  readonly channel: "stable" | "beta" | "preview";
  readonly status: "draft" | "approved" | "active" | "suspended" | "retired";
  readonly apiMajorVersions: readonly number[];
  readonly runtimes: readonly ("browser" | "node" | "webworker")[];
  readonly requestedCapabilities: readonly string[];
  readonly artifactSha256: string;
  readonly signatureAttestationRef: string;
  readonly sbomRef: string;
  readonly publishedAt: string;
  readonly approvedAt?: string;
  readonly resourceLimits: { readonly memoryMb: number; readonly cpuMillis: number; readonly timeoutMs: number };
}

/**
 * Validates extension registration metadata. It does not execute extensions,
 * verify artifact bytes/signatures, resolve dependencies, or persist registry state.
 */
export function createExtensionManifest(input: unknown) {
  if (!record(input) || !exactKeys(input, [
    "extensionId", "version", "publisherId", "scope", "channel", "status",
    "apiMajorVersions", "runtimes", "requestedCapabilities", "artifactSha256",
    "signatureAttestationRef", "sbomRef", "publishedAt", "approvedAt", "resourceLimits"
  ])) throw new TypeError("Extension manifest must be a plain object with supported fields.");
  if (typeof input.extensionId !== "string" || !EXTENSION_ID.test(input.extensionId)) throw new TypeError("Extension identifier is invalid.");
  if (!semver(input.version)) throw new TypeError("Extension version must use stable semantic versioning.");
  if (typeof input.publisherId !== "string" || !ID.test(input.publisherId)) throw new TypeError("A valid publisher identity is required.");
  if (!record(input.scope) || !exactKeys(input.scope, ["kind", "tenantId"])) throw new TypeError("Extension scope is invalid.");
  if (input.scope.kind === "platform") {
    if (input.scope.tenantId !== null) throw new TypeError("Platform extensions must not bind to a tenant.");
  } else if (input.scope.kind === "tenant") {
    if (typeof input.scope.tenantId !== "string" || !ID.test(input.scope.tenantId)) throw new TypeError("Tenant extensions require a valid tenant identifier.");
  } else throw new TypeError("Extension scope kind is unsupported.");
  if (!API_CHANNELS.has(input.channel) || !STATUSES.has(input.status)) throw new TypeError("Extension channel or lifecycle status is invalid.");
  if (!Array.isArray(input.apiMajorVersions) || input.apiMajorVersions.length < 1 || input.apiMajorVersions.length > 10 ||
      input.apiMajorVersions.some((value: unknown) => !Number.isSafeInteger(value) || Number(value) < 1 || Number(value) > 100) ||
      new Set(input.apiMajorVersions).size !== input.apiMajorVersions.length) throw new TypeError("One to ten unique API major versions are required.");
  if (!Array.isArray(input.runtimes) || input.runtimes.length < 1 || input.runtimes.length > 3 ||
      input.runtimes.some((value: unknown) => typeof value !== "string" || !RUNTIMES.has(value)) ||
      new Set(input.runtimes).size !== input.runtimes.length) throw new TypeError("Unique supported runtimes are required.");
  if (!Array.isArray(input.requestedCapabilities) || input.requestedCapabilities.length < 1 || input.requestedCapabilities.length > 20 ||
      input.requestedCapabilities.some((value: unknown) => typeof value !== "string" || !CAPABILITIES.has(value)) ||
      new Set(input.requestedCapabilities).size !== input.requestedCapabilities.length) {
    throw new TypeError("Requested capabilities must be unique, explicit and allowlisted; wildcard or privileged capabilities are not accepted.");
  }
  if (typeof input.artifactSha256 !== "string" || !SHA256.test(input.artifactSha256)) throw new TypeError("A SHA-256 artifact digest is required.");
  if (!safeReference(input.signatureAttestationRef, "attestation") || !safeReference(input.sbomRef, "sbom")) throw new TypeError("Signature attestation and SBOM references are required.");
  if (!instant(input.publishedAt)) throw new TypeError("publishedAt must be a valid UTC timestamp.");
  if (input.approvedAt !== undefined && !instant(input.approvedAt)) throw new TypeError("approvedAt must be a valid UTC timestamp.");
  if (input.status === "draft" && input.approvedAt !== undefined) throw new TypeError("Draft extensions cannot carry approval timestamps.");
  if (input.status !== "draft" && input.status !== "retired" && input.approvedAt === undefined) throw new TypeError("Approved lifecycle states require an approval timestamp.");
  if (input.approvedAt !== undefined && Date.parse(input.approvedAt) < Date.parse(input.publishedAt)) throw new TypeError("Approval cannot precede publication.");
  if (!record(input.resourceLimits) || !exactKeys(input.resourceLimits, ["memoryMb", "cpuMillis", "timeoutMs"]) ||
      !Number.isSafeInteger(input.resourceLimits.memoryMb) || input.resourceLimits.memoryMb < 16 || input.resourceLimits.memoryMb > 1024 ||
      !Number.isSafeInteger(input.resourceLimits.cpuMillis) || input.resourceLimits.cpuMillis < 100 || input.resourceLimits.cpuMillis > 4000 ||
      !Number.isSafeInteger(input.resourceLimits.timeoutMs) || input.resourceLimits.timeoutMs < 100 || input.resourceLimits.timeoutMs > 30000) {
    throw new TypeError("Extension resource limits are outside the approved bounds.");
  }
  return Object.freeze({
    schemaVersion: 1,
    extensionId: input.extensionId,
    version: input.version,
    publisherId: input.publisherId,
    scope: Object.freeze({ kind: input.scope.kind, tenantId: input.scope.tenantId }),
    channel: input.channel,
    status: input.status,
    apiMajorVersions: Object.freeze([...input.apiMajorVersions]),
    runtimes: Object.freeze([...input.runtimes]),
    requestedCapabilities: Object.freeze([...input.requestedCapabilities]),
    artifactSha256: input.artifactSha256,
    signatureAttestationRef: input.signatureAttestationRef,
    sbomRef: input.sbomRef,
    publishedAt: new Date(input.publishedAt).toISOString(),
    ...(input.approvedAt !== undefined ? { approvedAt: new Date(input.approvedAt).toISOString() } : {}),
    resourceLimits: Object.freeze({ ...input.resourceLimits })
  });
}

/** Evaluates whether a validated extension may be activated in the supplied trusted context. */
export function evaluateExtensionActivation(manifestInput: unknown, request: unknown) {
  if (!record(manifestInput) || manifestInput.schemaVersion !== 1) throw new TypeError("A validated extension manifest is required.");
  const manifest = createExtensionManifest(Object.fromEntries(Object.entries(manifestInput).filter(([key]) => key !== "schemaVersion")));
  if (!record(request) || !exactKeys(request, [
    "tenantId", "apiMajorVersion", "runtime", "asOf", "approverSubject", "operatorSubject", "allowPrerelease"
  ])) throw new TypeError("Activation request contains unsupported fields.");
  if (!(request.tenantId === null || (typeof request.tenantId === "string" && ID.test(request.tenantId))) ||
      !Number.isSafeInteger(request.apiMajorVersion) || request.apiMajorVersion < 1 || request.apiMajorVersion > 100 ||
      typeof request.runtime !== "string" || !RUNTIMES.has(request.runtime) ||
      !instant(request.asOf) ||
      typeof request.approverSubject !== "string" || !ID.test(request.approverSubject) ||
      typeof request.operatorSubject !== "string" || !ID.test(request.operatorSubject) ||
      (request.allowPrerelease !== undefined && typeof request.allowPrerelease !== "boolean")) {
    throw new TypeError("Activation request is malformed.");
  }
  if (manifest.status !== "approved") return invalid("EXTENSION_NOT_APPROVED");
  if (manifest.scope.kind === "platform" && request.tenantId !== null) return invalid("PLATFORM_SCOPE_MISMATCH");
  if (manifest.scope.kind === "tenant" && request.tenantId !== manifest.scope.tenantId) return invalid("TENANT_SCOPE_MISMATCH");
  if (manifest.publisherId === request.approverSubject || request.approverSubject === request.operatorSubject) return invalid("APPROVAL_NOT_INDEPENDENT");
  const approvedAt = Date.parse(manifest.approvedAt as string);
  const now = Date.parse(request.asOf);
  if (approvedAt > now || now - approvedAt > 15 * 60 * 1000) return invalid("APPROVAL_EXPIRED");
  if (manifest.channel !== "stable" && request.allowPrerelease !== true) return invalid("PRERELEASE_NOT_ALLOWED");
  if (!manifest.apiMajorVersions.includes(request.apiMajorVersion)) return invalid("API_MAJOR_UNSUPPORTED");
  if (!manifest.runtimes.includes(request.runtime)) return invalid("RUNTIME_UNSUPPORTED");
  return Object.freeze({
    allowed: true as const,
    reason: "EXTENSION_ACTIVATION_POLICY_VERIFIED" as const,
    extensionId: manifest.extensionId,
    version: manifest.version,
    scope: manifest.scope.kind,
    capabilityCount: manifest.requestedCapabilities.length,
    resourceLimits: manifest.resourceLimits
  });
}
