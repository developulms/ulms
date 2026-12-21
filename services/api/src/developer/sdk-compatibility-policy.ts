const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const PACKAGE = /^@ulms\/[a-z][a-z0-9-]{1,62}$/;
const RUNTIMES = new Set(["node", "browser", "react-native"]);
const CHANNELS = new Set(["stable", "beta", "preview"]);
const STATUSES = new Set(["active", "deprecated", "retired"]);

function record(value: unknown): value is Record<string, any> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}
function instant(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value)) return false;
  const ms = Date.parse(value);
  return Number.isFinite(ms) && new Date(ms).toISOString().replace(/\.000Z$/, "Z") === value.replace(/\.000Z$/, "Z");
}
function semver(value: unknown): value is string {
  return typeof value === "string" && SEMVER.test(value);
}
function compare(left: string, right: string): number {
  const a = left.split(".").map(Number);
  const b = right.split(".").map(Number);
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1;
  return 0;
}
function exactKeys(value: Record<string, any>, allowed: string[]): boolean {
  return Object.keys(value).every(key => allowed.includes(key));
}

/**
 * Validates immutable SDK release metadata. This policy does not publish
 * packages, resolve dependencies, sign artifacts or install SDKs.
 */
export function createSdkReleaseManifest(input: unknown) {
  if (!record(input)) throw new TypeError("SDK release manifest must be a plain object.");
  const allowed = ["packageName", "version", "channel", "status", "apiMajorVersions", "runtimes", "integrity", "publishedAt", "deprecatedAt", "supportUntil", "retiredAt"];
  if (!exactKeys(input, allowed)) throw new TypeError("SDK release manifest contains unsupported fields.");
  if (typeof input.packageName !== "string" || !PACKAGE.test(input.packageName)) {
    throw new TypeError("A valid @ulms package name is required.");
  }
  if (!semver(input.version)) throw new TypeError("SDK version must use stable semantic versioning.");
  if (!CHANNELS.has(input.channel)) throw new TypeError("SDK release channel is invalid.");
  if (!STATUSES.has(input.status)) throw new TypeError("SDK lifecycle status is invalid.");
  if (!Array.isArray(input.apiMajorVersions) || input.apiMajorVersions.length < 1 || input.apiMajorVersions.length > 10 ||
      input.apiMajorVersions.some((value: unknown) => !Number.isSafeInteger(value) || Number(value) < 1 || Number(value) > 100) ||
      new Set(input.apiMajorVersions).size !== input.apiMajorVersions.length) {
    throw new TypeError("One to ten unique supported API major versions are required.");
  }
  if (!Array.isArray(input.runtimes) || input.runtimes.length < 1 || input.runtimes.length > 3) {
    throw new TypeError("One to three supported runtime ranges are required.");
  }
  const runtimeNames = new Set<string>();
  const runtimes = input.runtimes.map((runtime: unknown) => {
    if (!record(runtime) || !exactKeys(runtime, ["name", "minVersion", "maxVersionExclusive"]) ||
        typeof runtime.name !== "string" || !RUNTIMES.has(runtime.name) ||
        !semver(runtime.minVersion) ||
        (runtime.maxVersionExclusive !== undefined && !semver(runtime.maxVersionExclusive))) {
      throw new TypeError("Each runtime must declare a supported name and valid semantic-version range.");
    }
    if (runtimeNames.has(runtime.name)) throw new TypeError("Runtime names must be unique.");
    runtimeNames.add(runtime.name);
    if (runtime.maxVersionExclusive !== undefined && compare(runtime.minVersion, runtime.maxVersionExclusive) >= 0) {
      throw new TypeError("Runtime maximum must be greater than its minimum.");
    }
    const normalized: Record<string, string> = { name: runtime.name, minVersion: runtime.minVersion };
    if (runtime.maxVersionExclusive !== undefined) normalized.maxVersionExclusive = runtime.maxVersionExclusive;
    return Object.freeze(normalized);
  });
  if (typeof input.integrity !== "string" || !/^sha512-[A-Za-z0-9+/]{86}==$/.test(input.integrity)) {
    throw new TypeError("SDK artifact must include a SHA-512 Subresource Integrity digest.");
  }
  if (!instant(input.publishedAt)) throw new TypeError("publishedAt must be a valid UTC timestamp.");
  if (input.status === "active" && (input.deprecatedAt !== undefined || input.retiredAt !== undefined)) {
    throw new TypeError("Active releases cannot include deprecation or retirement timestamps.");
  }
  if (input.status === "deprecated" && (!instant(input.deprecatedAt) || input.retiredAt !== undefined)) {
    throw new TypeError("Deprecated releases require deprecatedAt and cannot include retiredAt.");
  }
  if (input.status === "retired" && (!instant(input.retiredAt) || input.deprecatedAt !== undefined)) {
    throw new TypeError("Retired releases require retiredAt and cannot include deprecatedAt.");
  }
  const lifecycleAt = input.status === "deprecated" ? input.deprecatedAt : input.status === "retired" ? input.retiredAt : undefined;
  if (lifecycleAt !== undefined && Date.parse(lifecycleAt) < Date.parse(input.publishedAt)) {
    throw new TypeError("Lifecycle timestamps cannot precede publication.");
  }
  if (input.supportUntil !== undefined && (!instant(input.supportUntil) || Date.parse(input.supportUntil) < Date.parse(input.publishedAt))) {
    throw new TypeError("supportUntil must be a valid UTC timestamp no earlier than publication.");
  }
  if (input.status !== "active" && input.supportUntil === undefined) {
    throw new TypeError("Deprecated and retired releases require an explicit supportUntil boundary.");
  }
  if (input.status === "retired" && Date.parse(input.supportUntil) > Date.parse(input.retiredAt)) {
    throw new TypeError("Retirement cannot precede the end of the declared support period.");
  }
  return Object.freeze({
    schemaVersion: 1,
    packageName: input.packageName,
    version: input.version,
    channel: input.channel,
    status: input.status,
    apiMajorVersions: Object.freeze([...input.apiMajorVersions]),
    runtimes: Object.freeze(runtimes),
    integrity: input.integrity,
    publishedAt: new Date(input.publishedAt).toISOString(),
    ...(input.deprecatedAt !== undefined ? { deprecatedAt: new Date(input.deprecatedAt).toISOString() } : {}),
    ...(input.supportUntil !== undefined ? { supportUntil: new Date(input.supportUntil).toISOString() } : {}),
    ...(input.retiredAt !== undefined ? { retiredAt: new Date(input.retiredAt).toISOString() } : {})
  });
}

/** Evaluates whether a consumer runtime can use a declared SDK release. */
export function evaluateSdkCompatibility(manifest: unknown, request: unknown) {
  if (!record(manifest) || manifest.schemaVersion !== 1) throw new TypeError("A validated SDK release manifest is required.");
  const safeManifest = createSdkReleaseManifest(Object.fromEntries(Object.entries(manifest).filter(([key]) => key !== "schemaVersion")));
  if (!record(request) || !exactKeys(request, ["runtime", "runtimeVersion", "apiMajorVersion", "asOf", "allowPrerelease"])) {
    throw new TypeError("Compatibility request contains unsupported fields.");
  }
  if (typeof request.runtime !== "string" || !RUNTIMES.has(request.runtime) ||
      !semver(request.runtimeVersion) ||
      !Number.isSafeInteger(request.apiMajorVersion) || request.apiMajorVersion < 1 || request.apiMajorVersion > 100 ||
      !instant(request.asOf) ||
      (request.allowPrerelease !== undefined && typeof request.allowPrerelease !== "boolean")) {
    throw new TypeError("Compatibility request is malformed.");
  }
  const reasons: string[] = [];
  if (Date.parse(request.asOf) < Date.parse(safeManifest.publishedAt)) reasons.push("release_not_yet_published");
  if (safeManifest.status === "retired") reasons.push("release_retired");
  if (safeManifest.status === "deprecated" && typeof safeManifest.supportUntil === "string" && Date.parse(request.asOf) > Date.parse(safeManifest.supportUntil)) reasons.push("support_period_ended");
  if (safeManifest.channel !== "stable" && request.allowPrerelease !== true) reasons.push("prerelease_not_allowed");
  if (!safeManifest.apiMajorVersions.includes(request.apiMajorVersion)) reasons.push("api_major_unsupported");
  const runtime = safeManifest.runtimes.find((entry: Record<string, string>) => entry.name === request.runtime);
  if (!runtime) reasons.push("runtime_unsupported");
  else {
    if (compare(request.runtimeVersion, runtime.minVersion) < 0) reasons.push("runtime_below_minimum");
    if (runtime.maxVersionExclusive && compare(request.runtimeVersion, runtime.maxVersionExclusive) >= 0) reasons.push("runtime_at_or_above_exclusive_maximum");
  }
  return Object.freeze({
    compatible: reasons.length === 0,
    packageName: safeManifest.packageName,
    sdkVersion: safeManifest.version,
    reasons: Object.freeze(reasons)
  });
}
