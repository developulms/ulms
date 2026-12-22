const ENVIRONMENTS = new Set(["development", "test", "staging", "production"]);
const SERVICES = new Set(["ulms-api", "ulms-worker", "ulms-mongodb", "ulms-outbox", "ulms-provider-adapter"]);
const OPAQUE_SOURCE = /^src_[A-Za-z0-9_-]{8,120}$/;
const SAMPLE_ID = /^metric_[A-Za-z0-9_-]{8,120}$/;

const REGISTRY = Object.freeze({
  "ulms.http.server.request.count": Object.freeze({ unit: "count", integer: true, services: new Set(["ulms-api"]), min: 0, max: 1_000_000_000_000, dimensions: Object.freeze(["method", "statusClass", "routeGroup"]) }),
  "ulms.http.server.error_rate_bps": Object.freeze({ unit: "basis_points", integer: true, services: new Set(["ulms-api"]), min: 0, max: 10_000, dimensions: Object.freeze(["routeGroup"]) }),
  "ulms.http.server.duration_p95_ms": Object.freeze({ unit: "milliseconds", services: new Set(["ulms-api"]), min: 0, max: 600_000, dimensions: Object.freeze(["routeGroup"]) }),
  "ulms.worker.queue.lag_ms": Object.freeze({ unit: "milliseconds", services: new Set(["ulms-worker"]), min: 0, max: 604_800_000, dimensions: Object.freeze(["queue"]) }),
  "ulms.outbox.pending.count": Object.freeze({ unit: "count", services: new Set(["ulms-outbox"]), min: 0, max: 1_000_000_000, dimensions: Object.freeze(["eventType"]) }),
  "ulms.mongodb.selection.failures.count": Object.freeze({ unit: "count", services: new Set(["ulms-mongodb"]), min: 0, max: 1_000_000_000, dimensions: Object.freeze(["clusterRole"]) }),
  "ulms.provider.request.failures.count": Object.freeze({ unit: "count", services: new Set(["ulms-provider-adapter"]), min: 0, max: 1_000_000_000, dimensions: Object.freeze(["providerClass"]) })
});
const DIMENSION_VALUES = Object.freeze({
  method: new Set(["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]),
  statusClass: new Set(["1xx", "2xx", "3xx", "4xx", "5xx"]),
  routeGroup: new Set(["academic", "learning", "records", "finance", "library", "communications", "platform", "health", "other"]),
  queue: new Set(["default", "mail", "integration", "provisioning", "analytics"]),
  eventType: new Set(["academic", "communication", "finance", "integration", "platform"]),
  clusterRole: new Set(["primary", "secondary"]),
  providerClass: new Set(["identity", "payment", "library", "hosting", "messaging"])
});

function fail(message: string): never { throw new TypeError(message); }

function strictRecord(value: unknown, allowed: readonly string[], required: readonly string[], field: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(field + " must be a plain object.");
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) fail(field + " must be a plain object.");
  const keys = Reflect.ownKeys(value);
  if (keys.some(key => typeof key !== "string" || !allowed.includes(key))) fail(field + " contains unsupported properties.");
  for (const key of keys as string[]) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || descriptor.enumerable !== true || !("value" in descriptor)) fail(field + " must contain only enumerable data properties.");
  }
  for (const key of required) if (!Object.prototype.hasOwnProperty.call(value, key)) fail(field + " is missing " + key + ".");
  return value as Record<string, unknown>;
}

function canonicalInstant(value: unknown, field: string, now: Date): string {
  if (typeof value !== "string") fail(field + " must be a canonical UTC timestamp.");
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed) || new Date(parsed).toISOString() !== value || parsed > now.getTime() + 300_000 || parsed < now.getTime() - 86_400_000) {
    fail(field + " must be canonical, recent and non-future.");
  }
  return value;
}

function validateDimensions(value: unknown, allowed: readonly string[]) {
  const source = value === undefined ? {} : strictRecord(value, allowed, [], "Metric dimensions");
  const result: Record<string, string> = {};
  for (const key of Object.keys(source)) {
    const permitted = DIMENSION_VALUES[key as keyof typeof DIMENSION_VALUES];
    const item = source[key];
    if (!permitted || typeof item !== "string" || !permitted.has(item)) fail("Metric dimension " + key + " contains an unsupported or high-cardinality value.");
    result[key] = item;
  }
  return Object.freeze(result);
}

/** Validates one privacy-minimized, bounded platform metric sample; no persistence or export occurs. */
export function createPrivacySafeMetricSample(input: unknown, now = new Date()) {
  const source = strictRecord(input,
    ["sampleId", "sourceReference", "serviceId", "environment", "metricName", "unit", "value", "observedAt", "windowStart", "windowEnd", "dimensions"],
    ["sampleId", "sourceReference", "serviceId", "environment", "metricName", "unit", "value", "observedAt", "windowStart", "windowEnd"],
    "Metric sample");
  if (typeof source.sampleId !== "string" || !SAMPLE_ID.test(source.sampleId)) fail("sampleId is invalid.");
  if (typeof source.sourceReference !== "string" || !OPAQUE_SOURCE.test(source.sourceReference)) fail("sourceReference must be an opaque evidence reference.");
  if (typeof source.serviceId !== "string" || !SERVICES.has(source.serviceId)) fail("serviceId is not registered.");
  if (typeof source.environment !== "string" || !ENVIRONMENTS.has(source.environment)) fail("environment is not registered.");
  if (typeof source.metricName !== "string" || !Object.prototype.hasOwnProperty.call(REGISTRY, source.metricName)) fail("metricName is not registered.");
  const definition = REGISTRY[source.metricName as keyof typeof REGISTRY];
  if (source.unit !== definition.unit) fail("Metric unit does not match the registered metric definition.");
  if (!definition.services.has(source.serviceId as string)) fail("Metric service does not match the registered producer.");
  if (typeof source.value !== "number" || !Number.isFinite(source.value) || source.value < definition.min || source.value > definition.max || ("integer" in definition && definition.integer === true && !Number.isSafeInteger(source.value))) fail("Metric value is outside the registered range or precision.");
  const observedAt = canonicalInstant(source.observedAt, "observedAt", now);
  const windowStart = canonicalInstant(source.windowStart, "windowStart", now);
  const windowEnd = canonicalInstant(source.windowEnd, "windowEnd", now);
  const start = Date.parse(windowStart), end = Date.parse(windowEnd), observed = Date.parse(observedAt);
  if (end <= start || end - start > 3_600_000 || observed < end) fail("Metric observation window is invalid.");
  const dimensions = validateDimensions(source.dimensions, definition.dimensions);
  return Object.freeze({
    schemaVersion: 1,
    sampleId: source.sampleId,
    sourceReference: source.sourceReference,
    serviceId: source.serviceId,
    environment: source.environment,
    metricName: source.metricName,
    unit: source.unit,
    value: source.value,
    observedAt,
    windowStart,
    windowEnd,
    dimensions
  });
}

/** Validates a homogeneous, duplicate-free batch before an ingestion adapter persists it. */
export function validatePrivacySafeMetricBatch(value: unknown, now = new Date()) {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype || value.length < 1 || value.length > 500) fail("Metric batch must be a bounded ordinary array.");
  const keys = Reflect.ownKeys(value);
  if (keys.length !== value.length + 1 || !keys.includes("length")) fail("Metric batch must be dense and contain no extra properties.");
  const samples = [];
  const sampleIds = new Set<string>();
  let serviceId: string | undefined;
  let environment: string | undefined;
  for (let index = 0; index < value.length; index++) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (!descriptor || descriptor.enumerable !== true || !("value" in descriptor)) fail("Metric batch cannot contain holes or accessor properties.");
    const sample = createPrivacySafeMetricSample(descriptor.value, now);
    if (sampleIds.has(sample.sampleId)) fail("Metric batch contains duplicate sample IDs.");
    if (serviceId !== undefined && sample.serviceId !== serviceId) fail("Metric batch must contain one registered service.");
    if (environment !== undefined && sample.environment !== environment) fail("Metric batch must contain one environment.");
    sampleIds.add(sample.sampleId);
    serviceId = sample.serviceId;
    environment = sample.environment;
    samples.push(sample);
  }
  return Object.freeze({
    schemaVersion: 1,
    serviceId,
    environment,
    sampleCount: samples.length,
    samples: Object.freeze(samples)
  });
}
