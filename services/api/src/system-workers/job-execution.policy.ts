import { BadRequestException } from "@nestjs/common";
import { types as utilTypes } from "node:util";

const JOB_TYPE = /^[a-z][a-z0-9.-]{2,119}$/;
const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const MAX_PAYLOAD_BYTES = 64 * 1024;
const MAX_DEPTH = 12;
const MAX_ARRAY_ITEMS = 100;
const MAX_OBJECT_PROPERTIES = 100;
const MAX_PAYLOAD_NODES = 500;

type PayloadBudget = { nodes: number };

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

function snapshotRecord(value: unknown, field: string, allowedKeys?: readonly string[]): Record<string, unknown> {
  let prototype: object | null;
  let keys: (string | symbol)[];
  let descriptors: PropertyDescriptorMap;
  try {
    if (!value || typeof value !== "object" || Array.isArray(value) || utilTypes.isProxy(value)) {
      throw new BadRequestException(`${field} must be a plain object.`);
    }
    prototype = Object.getPrototypeOf(value);
    keys = Reflect.ownKeys(value);
    descriptors = Object.getOwnPropertyDescriptors(value);
  } catch (error) {
    if (error instanceof BadRequestException) throw error;
    throw new BadRequestException(`${field} cannot be safely inspected.`);
  }
  if (prototype !== Object.prototype) {
    throw new BadRequestException(`${field} must be a plain object.`);
  }
  if (keys.length > MAX_OBJECT_PROPERTIES) {
    throw new BadRequestException(`${field} contains too many properties.`);
  }
  if (keys.some(key => typeof key !== "string" || (allowedKeys && !allowedKeys.includes(key)))) {
    throw new BadRequestException(`${field} contains unsupported properties.`);
  }
  const snapshot: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const key of keys as string[]) {
    const descriptor = descriptors[key];
    if (!descriptor || descriptor.enumerable !== true ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
      throw new BadRequestException(`${field} properties must be enumerable data properties.`);
    }
    snapshot[key] = descriptor.value;
  }
  return snapshot;
}

function snapshotJsonValue(value: unknown, depth: number, budget: PayloadBudget): unknown {
  if (depth > MAX_DEPTH) throw new BadRequestException("Job payload exceeds the maximum nesting depth.");
  budget.nodes += 1;
  if (budget.nodes > MAX_PAYLOAD_NODES) throw new BadRequestException("Job payload exceeds the maximum node count.");
  if (value === null || typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new BadRequestException("Job payload contains a non-finite number.");
    return value;
  }
  try {
    if (Array.isArray(value)) {
      if (utilTypes.isProxy(value) || Object.getPrototypeOf(value) !== Array.prototype) {
        throw new BadRequestException("Job payload arrays must use the standard array prototype.");
      }
      const lengthDescriptor = Object.getOwnPropertyDescriptor(value, "length");
      if (!lengthDescriptor || !Object.prototype.hasOwnProperty.call(lengthDescriptor, "value") ||
          !Number.isSafeInteger(lengthDescriptor.value) || lengthDescriptor.value < 0) {
        throw new BadRequestException("Job payload arrays have an invalid length descriptor.");
      }
      const arrayLength = lengthDescriptor.value as number;
      if (arrayLength > MAX_ARRAY_ITEMS) throw new BadRequestException("Job payload arrays exceed the maximum item count.");
      const keys = Reflect.ownKeys(value);
      if (keys.length !== arrayLength + 1 ||
          keys.some((key) => key !== "length" &&
            (typeof key !== "string" || !/^(0|[1-9][0-9]*)$/.test(key) ||
              Number(key) >= arrayLength))) {
        throw new BadRequestException("Job payload arrays contain unsupported properties.");
      }
      const result: unknown[] = [];
      for (let index = 0; index < arrayLength; index += 1) {
        const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
        if (!descriptor || descriptor.enumerable !== true ||
            !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
          throw new BadRequestException("Job payload arrays must be dense data arrays.");
        }
        result.push(snapshotJsonValue(descriptor.value, depth + 1, budget));
      }
      return result;
    }
    const object = snapshotRecord(value, "Job payload value");
    const result: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    for (const [key, nested] of Object.entries(object)) {
      if (key === "__proto__" || key === "prototype" || key === "constructor") {
        throw new BadRequestException("Job payload contains a prohibited property.");
      }
      result[key] = snapshotJsonValue(nested, depth + 1, budget);
    }
    return result;
  } catch (error) {
    if (error instanceof BadRequestException) throw error;
    throw new BadRequestException("Job payload cannot be safely inspected.");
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
  const input = snapshotRecord(value, "Retry policy", ["maxAttempts", "baseDelayMs", "maxDelayMs", "multiplier"]);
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
  const value = snapshotRecord(input, "Job envelope", ["jobId", "jobType", "idempotencyKey", "payload", "retry"]);
  if (Object.keys(value).length !== 5) {
    throw new BadRequestException("Job envelope is missing required fields.");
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
  const payloadBudget: PayloadBudget = { nodes: 0 };
  const payload = snapshotJsonValue(value.payload, 0, payloadBudget);
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new BadRequestException("Job payload must be a plain object.");
  }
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
