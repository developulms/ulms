import { BadRequestException } from "@nestjs/common";

const JOB_TYPE = /^[a-z][a-z0-9.-]{2,119}$/;
const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const MAX_PAYLOAD_BYTES = 64 * 1024;
const MAX_DEPTH = 12;

export interface JobRetryPolicy {
  readonly maxAttempts: number;
  readonly baseDelayMs: number;
  readonly maxDelayMs: number;
  readonly multiplier: number;
}

export interface JobEnvelope {
  readonly jobId: string;
  readonly tenantId: string;
  readonly jobType: string;
  readonly idempotencyKey: string;
  readonly payload: Readonly<Record<string, unknown>>;
  readonly retry: JobRetryPolicy;
}

function record(value: unknown, field: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      Object.getPrototypeOf(value) !== Object.prototype) {
    throw new BadRequestException(`${field} must be a plain object.`);
  }
  return value as Record<string, unknown>;
}

function validateJsonValue(value: unknown, depth: number): void {
  if (depth > MAX_DEPTH) throw new BadRequestException("Job payload exceeds the maximum nesting depth.");
  if (value === null || typeof value === "string" || typeof value === "boolean") return;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new BadRequestException("Job payload contains a non-finite number.");
    return;
  }
  if (Array.isArray(value)) {
    if (Object.getPrototypeOf(value) !== Array.prototype) {
      throw new BadRequestException("Job payload arrays must use the standard array prototype.");
    }
    const keys = Reflect.ownKeys(value);
    if (keys.length !== value.length + 1 ||
        keys.some((key) => key !== "length" &&
          (typeof key !== "string" || !/^(0|[1-9][0-9]*)$/.test(key) ||
            Number(key) >= value.length))) {
      throw new BadRequestException("Job payload arrays contain unsupported properties.");
    }
    for (let index = 0; index < value.length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || descriptor.enumerable !== true ||
          !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
        throw new BadRequestException("Job payload arrays must be dense data arrays.");
      }
      validateJsonValue(descriptor.value, depth + 1);
    }
    return;
  }
  const object = record(value, "Job payload value");
  const keys = Reflect.ownKeys(object);
  for (const key of keys) {
    if (typeof key !== "string") {
      throw new BadRequestException("Job payload contains unsupported symbol properties.");
    }
    if (key === "__proto__" || key === "prototype" || key === "constructor") {
      throw new BadRequestException("Job payload contains a prohibited property.");
    }
    const descriptor = Object.getOwnPropertyDescriptor(object, key);
    if (!descriptor || descriptor.enumerable !== true ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
      throw new BadRequestException("Job payload properties must be enumerable data properties.");
    }
    validateJsonValue(descriptor.value, depth + 1);
  }
}

function deepFreezeJson<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const nested of Object.values(value as Record<string, unknown>)) deepFreezeJson(nested);
  }
  return value;
}

function normalizeRetryPolicy(value: unknown): JobRetryPolicy {
  const input = record(value, "Retry policy");
  const keys = Object.keys(input).sort();
  if (keys.join(",") !== "baseDelayMs,maxAttempts,maxDelayMs,multiplier") {
    throw new BadRequestException("Retry policy fields are invalid.");
  }
  const { maxAttempts, baseDelayMs, maxDelayMs, multiplier } = input;
  if (typeof maxAttempts !== "number" || !Number.isSafeInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 20 ||
      typeof baseDelayMs !== "number" || !Number.isSafeInteger(baseDelayMs) || baseDelayMs < 100 || baseDelayMs > 60000 ||
      typeof maxDelayMs !== "number" || !Number.isSafeInteger(maxDelayMs) || maxDelayMs < baseDelayMs || maxDelayMs > 86400000 ||
      typeof multiplier !== "number" || !Number.isFinite(multiplier) || multiplier < 1 || multiplier > 10) {
    throw new BadRequestException("Retry policy values are outside the supported bounds.");
  }
  return Object.freeze({ maxAttempts, baseDelayMs, maxDelayMs, multiplier });
}

/** Builds a job envelope using tenant identity supplied by trusted server context. */
export function normalizeJobEnvelope(input: unknown, trustedTenantId: unknown): JobEnvelope {
  const value = record(input, "Job envelope");
  const allowed = new Set(["jobId", "jobType", "idempotencyKey", "payload", "retry"]);
  if (Object.keys(value).some(key => !allowed.has(key))) {
    throw new BadRequestException("Job envelope contains unsupported fields.");
  }
  if (typeof trustedTenantId !== "string" || !IDENTIFIER.test(trustedTenantId)) {
    throw new BadRequestException("Trusted tenant context is required.");
  }
  if (typeof value.jobId !== "string" || !IDENTIFIER.test(value.jobId) ||
      typeof value.idempotencyKey !== "string" || !IDENTIFIER.test(value.idempotencyKey)) {
    throw new BadRequestException("Job identifiers are invalid.");
  }
  if (typeof value.jobType !== "string" || !JOB_TYPE.test(value.jobType)) {
    throw new BadRequestException("Job type is invalid.");
  }
  const payload = record(value.payload, "Job payload");
  validateJsonValue(payload, 0);
  const serialized = JSON.stringify(payload);
  if (Buffer.byteLength(serialized, "utf8") > MAX_PAYLOAD_BYTES) {
    throw new BadRequestException("Job payload exceeds the maximum serialized size.");
  }
  const normalizedPayload = deepFreezeJson(JSON.parse(serialized) as Record<string, unknown>);
  return Object.freeze({
    jobId: value.jobId,
    tenantId: trustedTenantId,
    jobType: value.jobType,
    idempotencyKey: value.idempotencyKey,
    payload: normalizedPayload,
    retry: normalizeRetryPolicy(value.retry)
  });
}

/** attempt is one-based: the first retry uses baseDelayMs. */
export function calculateRetryDelayMs(attempt: number, policy: JobRetryPolicy): number {
  const normalized = normalizeRetryPolicy(policy);
  if (!Number.isSafeInteger(attempt) || attempt < 1 || attempt >= normalized.maxAttempts) {
    throw new BadRequestException("Retry attempt is outside the configured retry window.");
  }
  return Math.min(normalized.maxDelayMs, Math.round(normalized.baseDelayMs * Math.pow(normalized.multiplier, attempt - 1)));
}
