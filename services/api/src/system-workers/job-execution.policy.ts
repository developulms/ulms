import { BadRequestException } from "@nestjs/common";
import { types as utilTypes } from "node:util";

const JOB_TYPE = /^[a-z][a-z0-9.-]{2,119}$/;
const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const MAX_PAYLOAD_BYTES = 64 * 1024;
const MAX_DEPTH = 12;
const MAX_ARRAY_ITEMS = 100;
const MAX_OBJECT_PROPERTIES = 100;
const MAX_PAYLOAD_NODES = 500;

type PayloadBudget = { nodes: number; utf8Bytes: number };

function consumeNode(budget: PayloadBudget): void {
  budget.nodes += 1;
  if (budget.nodes > MAX_PAYLOAD_NODES) throw new BadRequestException("Job payload exceeds the maximum node count.");
}

function consumeText(value: string, budget: PayloadBudget): void {
  const bytes = Buffer.byteLength(value, "utf8");
  if (bytes > MAX_PAYLOAD_BYTES - budget.utf8Bytes) throw new BadRequestException("Job payload exceeds the maximum aggregate text size.");
  budget.utf8Bytes += bytes;
}

export interface JobRetryPolicy {
  maxAttempts: number;
  baseDelayMs: number;
  maxDelayMs: number;
  multiplier: number;
}

export interface JobEnvelope {
  jobId: string;
  tenantId: string;
  jobType: string;
  idempotencyKey: string;
  payload: Record<string, unknown>;
  retry: JobRetryPolicy;
}

/** Copy only own enumerable data properties; never invoke caller-controlled getters. */
function record(value: unknown, field: string): Record<string, unknown> {
  try {
    if (!value || typeof value !== "object" || Array.isArray(value) || utilTypes.isProxy(value) ||
        Object.getPrototypeOf(value) !== Object.prototype) {
      throw new BadRequestException(`${field} must be a plain object.`);
    }
    const keys = Reflect.ownKeys(value);
    if (keys.length > MAX_OBJECT_PROPERTIES) throw new BadRequestException(`${field} contains too many properties.`);
    const snapshot: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    for (const key of keys) {
      if (typeof key !== "string") {
        throw new BadRequestException(`${field} contains an unsupported property.`);
      }
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !descriptor.enumerable || !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
        throw new BadRequestException(`${field} must contain only enumerable data properties.`);
      }
      snapshot[key] = descriptor.value;
    }
    return snapshot;
  } catch (error) {
    if (error instanceof BadRequestException) throw error;
    throw new BadRequestException(`${field} could not be safely inspected.`);
  }
}

function normalizeJsonArray(value: unknown[], depth: number, budget: PayloadBudget): readonly unknown[] {
  try {
    if (utilTypes.isProxy(value) || Object.getPrototypeOf(value) !== Array.prototype) {
      throw new BadRequestException("Job payload arrays must be plain arrays.");
    }
    const lengthDescriptor = Object.getOwnPropertyDescriptor(value, "length");
    const length = lengthDescriptor?.value;
    if (!Number.isSafeInteger(length) || length < 0 || length > MAX_ARRAY_ITEMS) throw new BadRequestException("Job payload arrays exceed the maximum item count.");
    const keys = Reflect.ownKeys(value);
    if (keys.length !== length + 1) {
      throw new BadRequestException("Job payload arrays must be dense and contain no extra properties.");
    }
    for (const key of keys) {
      if (key === "length") continue;
      if (typeof key !== "string" || !/^(0|[1-9][0-9]*)$/.test(key) || Number(key) >= length) {
        throw new BadRequestException("Job payload arrays contain an unsupported property.");
      }
    }
    const output: unknown[] = [];
    for (let index = 0; index < length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || !descriptor.enumerable || !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
        throw new BadRequestException("Job payload arrays must contain only data elements.");
      }
      output.push(normalizeJsonValue(descriptor.value, depth + 1, budget));
    }
    return Object.freeze(output);
  } catch (error) {
    if (error instanceof BadRequestException) throw error;
    throw new BadRequestException("Job payload array could not be safely inspected.");
  }
}

function normalizeJsonValue(value: unknown, depth: number, budget: PayloadBudget): unknown {
  if (depth > MAX_DEPTH) throw new BadRequestException("Job payload exceeds the maximum nesting depth.");
  consumeNode(budget);
  if (typeof value === "string") { consumeText(value, budget); return value; }
  if (value === null || typeof value === "boolean") return value;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new BadRequestException("Job payload contains a non-finite number.");
    return value;
  }
  try {
    if (Array.isArray(value)) return normalizeJsonArray(value, depth, budget);
  } catch (error) {
    if (error instanceof BadRequestException) throw error;
    throw new BadRequestException("Job payload could not be safely inspected.");
  }
  const input = record(value, "Job payload value");
  const output: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const [key, item] of Object.entries(input)) {
    consumeText(key, budget);
    if (key === "__proto__" || key === "prototype" || key === "constructor") {
      throw new BadRequestException("Job payload contains a prohibited property.");
    }
    output[key] = normalizeJsonValue(item, depth + 1, budget);
  }
  return Object.freeze(output);
}

function normalizeJsonObject(value: unknown, field: string, budget: PayloadBudget): Record<string, unknown> {
  consumeNode(budget);
  const input = record(value, field);
  const output: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const [key, item] of Object.entries(input)) {
    consumeText(key, budget);
    if (key === "__proto__" || key === "prototype" || key === "constructor") {
      throw new BadRequestException("Job payload contains a prohibited property.");
    }
    output[key] = normalizeJsonValue(item, 1, budget);
  }
  return Object.freeze(output);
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

/**
 * Builds a job envelope using tenant identity supplied by trusted server context.
 * It deliberately does not accept tenantId from the job payload.
 */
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
  const budget: PayloadBudget = { nodes: 0, utf8Bytes: 0 };
  const payload = normalizeJsonObject(value.payload, "Job payload", budget);
  const serialized = JSON.stringify(payload);
  if (Buffer.byteLength(serialized, "utf8") > MAX_PAYLOAD_BYTES) {
    throw new BadRequestException("Job payload exceeds the maximum serialized size.");
  }
  return Object.freeze({
    jobId: value.jobId,
    tenantId: trustedTenantId,
    jobType: value.jobType,
    idempotencyKey: value.idempotencyKey,
    payload,
    retry: normalizeRetryPolicy(value.retry)
  });
}

/** attempt is one-based: the first retry uses baseDelayMs. */
export function calculateRetryDelayMs(attempt: number, policy: JobRetryPolicy): number {
  const verifiedPolicy = normalizeRetryPolicy(policy);
  if (!Number.isSafeInteger(attempt) || attempt < 1 || attempt >= verifiedPolicy.maxAttempts) {
    throw new BadRequestException("Retry attempt is outside the configured retry window.");
  }
  return Math.min(verifiedPolicy.maxDelayMs,
    Math.round(verifiedPolicy.baseDelayMs * Math.pow(verifiedPolicy.multiplier, attempt - 1)));
}
