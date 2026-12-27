import { types as utilTypes } from "node:util";
import { BadRequestException } from "@nestjs/common";

const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:@/-]{0,127}$/;
const IDEMPOTENCY = /^[A-Za-z0-9][A-Za-z0-9._:-]{7,127}$/;
const SHA256 = /^[a-f0-9]{64}$/;
const OFFLINE_TYPES = new Set(["public_course_content","user_preferences","draft_workspace"]);
const MAX_PAYLOAD_BYTES = 5 * 1024 * 1024;

export type OfflineAggregateType = "public_course_content" | "user_preferences" | "draft_workspace";
export type OfflineOperation = "create" | "update" | "delete";
export type OfflineSyncState = "queued" | "acknowledged" | "conflict" | "rejected";
export interface OfflineMutationEnvelope {
  readonly tenantId: string;
  readonly deviceId: string;
  readonly policyId: string;
  readonly operationId: string;
  readonly aggregateType: OfflineAggregateType;
  readonly aggregateId: string;
  readonly operation: OfflineOperation;
  readonly baseVersion: number;
  readonly schemaVersion: number;
  readonly localSequence: number;
  readonly payloadSizeBytes: number;
  readonly payloadDigest: string;
  readonly idempotencyKey: string;
  readonly classification: "public" | "internal";
  readonly queuedAt: string;
  readonly expiresAt: string;
  readonly state: OfflineSyncState;
  readonly syncReceiptId?: string;
  readonly serverVersion?: number;
  readonly processedAt?: string;
  readonly conflictReason?: string;
}
function fail(message: string): never { throw new BadRequestException(message); }
function strictRecord(value: unknown, allowed: readonly string[], required: readonly string[], field: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value) || utilTypes.isProxy(value)) fail(field + " must be a plain object.");
  try {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) fail(field + " must be a plain object.");
    const snapshot: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    const keys = Reflect.ownKeys(value);
    if (keys.some(key => typeof key !== "string" || !allowed.includes(key))) fail(field + " contains unsupported fields.");
    for (const key of keys as string[]) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || descriptor.enumerable !== true || !("value" in descriptor)) fail(field + " cannot contain accessor or non-enumerable properties.");
      snapshot[key] = descriptor.value;
    }
    for (const key of required) if (!Object.prototype.hasOwnProperty.call(snapshot, key)) fail(field + "." + key + " is required.");
    return snapshot;
  } catch (error) {
    if (error instanceof BadRequestException) throw error;
    fail(field + " could not be safely inspected.");
  }
}
function strictAggregateTypes(value: unknown): string[] {
  if (!Array.isArray(value) || utilTypes.isProxy(value) || Object.getPrototypeOf(value) !== Array.prototype || value.length < 1 || value.length > 3) fail("Device policy contains unsupported offline aggregate types.");
  try {
    const keys = Reflect.ownKeys(value);
    if (keys.length !== value.length + 1 || !keys.includes("length")) fail("Device policy aggregate types must be dense and contain no extra properties.");
    const result: string[] = [];
    for (let index = 0; index < value.length; index++) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || descriptor.enumerable !== true || !("value" in descriptor)) fail("Device policy aggregate types cannot contain holes or accessors.");
      const item = descriptor.value;
      if (typeof item !== "string" || !OFFLINE_TYPES.has(item) || result.includes(item)) fail("Device policy contains unsupported or duplicate offline aggregate types.");
      result.push(item);
    }
    return result;
  } catch (error) {
    if (error instanceof BadRequestException) throw error;
    fail("Device policy aggregate types could not be safely inspected.");
  }
}
function identifier(value: unknown, field: string): string {
  if (typeof value !== "string" || !IDENTIFIER.test(value) || value.trim() !== value) fail(field + " must be a valid identifier.");
  return value;
}
function timestamp(value: unknown, field: string): string {
  if (typeof value !== "string" || value.length > 40) fail(field + " must be a canonical UTC ISO timestamp.");
  const parsed = new Date(value);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString() !== value) fail(field + " must be a canonical UTC ISO timestamp.");
  return value;
}
function positiveInteger(value: unknown, field: string): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value <= 0) fail(field + " must be a positive safe integer.");
  return value;
}

/** Creates a bounded offline mutation envelope. Tenant/device identity and policy are supplied by the trusted server/device registry, not client payload fields. */
export function createOfflineMutationEnvelope(input: unknown, trustedTenantId: unknown, trustedDeviceId: unknown, devicePolicy: unknown): OfflineMutationEnvelope {
  const tenantId=identifier(trustedTenantId,"trustedTenantId"), deviceId=identifier(trustedDeviceId,"trustedDeviceId");
  const policy=strictRecord(devicePolicy,["tenantId","deviceId","policyId","enabled","maxPayloadBytes","allowedAggregateTypes","expiresAt"],["tenantId","deviceId","policyId","enabled","maxPayloadBytes","allowedAggregateTypes","expiresAt"],"device policy");
  if (policy.tenantId!==tenantId || policy.deviceId!==deviceId) fail("Offline device policy must match the trusted tenant and registered device.");
  if (policy.enabled!==true) fail("Offline synchronization is disabled for this device.");
  const policyId=identifier(policy.policyId,"policyId");
  if (typeof policy.maxPayloadBytes!=="number" || !Number.isSafeInteger(policy.maxPayloadBytes) || policy.maxPayloadBytes<1 || policy.maxPayloadBytes>MAX_PAYLOAD_BYTES) fail("Device policy maxPayloadBytes must be between 1 byte and 5 MiB.");
  const allowedAggregateTypes = strictAggregateTypes(policy.allowedAggregateTypes);
  const source=strictRecord(input,["operationId","aggregateType","aggregateId","operation","baseVersion","schemaVersion","localSequence","payloadSizeBytes","payloadDigest","idempotencyKey","queuedAt","expiresAt"],["operationId","aggregateType","aggregateId","operation","baseVersion","schemaVersion","localSequence","payloadSizeBytes","payloadDigest","idempotencyKey","queuedAt","expiresAt"],"offline mutation");
  if (typeof source.aggregateType!=="string" || !OFFLINE_TYPES.has(source.aggregateType) || !allowedAggregateTypes.includes(source.aggregateType)) fail("This aggregate type is not permitted for offline storage.");
  const classification=source.aggregateType==="public_course_content"?"public":"internal";
  if (source.operation!=="create" && source.operation!=="update" && source.operation!=="delete") fail("Offline operation must be create, update or delete.");
  if (typeof source.baseVersion!=="number" || !Number.isSafeInteger(source.baseVersion) || source.baseVersion<0) fail("baseVersion must be a non-negative safe integer.");
  if (source.operation==="create" && source.baseVersion!==0) fail("Create operations must use baseVersion zero.");
  if (source.operation!=="create" && source.baseVersion<1) fail("Update/delete operations require an existing baseVersion.");
  const schemaVersion=positiveInteger(source.schemaVersion,"schemaVersion"), localSequence=positiveInteger(source.localSequence,"localSequence");
  if (typeof source.payloadSizeBytes!=="number" || !Number.isSafeInteger(source.payloadSizeBytes) || source.payloadSizeBytes<1 || source.payloadSizeBytes>policy.maxPayloadBytes) fail("payloadSizeBytes exceeds the registered device policy limit.");
  if (typeof source.payloadDigest!=="string" || !SHA256.test(source.payloadDigest)) fail("payloadDigest must be a lowercase SHA-256 digest.");
  if (typeof source.idempotencyKey!=="string" || !IDEMPOTENCY.test(source.idempotencyKey)) fail("A valid offline idempotency key is required.");
  const queuedAt=timestamp(source.queuedAt,"queuedAt");
  const expiresAt=timestamp(source.expiresAt,"expiresAt");
  if (expiresAt<=queuedAt) fail("expiresAt must follow queuedAt.");
  if (expiresAt>timestamp(policy.expiresAt,"devicePolicy.expiresAt")) fail("Offline mutation expiry exceeds the registered device policy.");
  return Object.freeze({
    tenantId,deviceId,policyId,operationId:identifier(source.operationId,"operationId"),
    aggregateType:source.aggregateType as OfflineAggregateType,aggregateId:identifier(source.aggregateId,"aggregateId"),
    operation:source.operation as OfflineOperation,baseVersion:source.baseVersion,schemaVersion,localSequence,
    payloadSizeBytes:source.payloadSizeBytes,payloadDigest:source.payloadDigest,idempotencyKey:source.idempotencyKey,
    classification:classification as "public"|"internal",queuedAt,expiresAt,state:"queued"
  });
}

/** Records a trusted server sync outcome. Conflicts are surfaced; the policy never performs last-write-wins or silent merge. */
export function recordOfflineSyncOutcome(envelope: OfflineMutationEnvelope, trustedTenantId: unknown, trustedDeviceId: unknown, response: unknown): OfflineMutationEnvelope {
  const tenantId=identifier(trustedTenantId,"trustedTenantId"),deviceId=identifier(trustedDeviceId,"trustedDeviceId");
  const current = strictRecord(envelope,
    ["tenantId","deviceId","policyId","operationId","aggregateType","aggregateId","operation","baseVersion","schemaVersion","localSequence","payloadSizeBytes","payloadDigest","idempotencyKey","classification","queuedAt","expiresAt","state","syncReceiptId","serverVersion","processedAt","conflictReason"],
    ["tenantId","deviceId","policyId","operationId","aggregateType","aggregateId","operation","baseVersion","schemaVersion","localSequence","payloadSizeBytes","payloadDigest","idempotencyKey","classification","queuedAt","expiresAt","state"],
    "offline mutation envelope");
  if (current.tenantId!==tenantId || current.deviceId!==deviceId) fail("Offline sync outcome is outside the trusted tenant/device scope.");
  if (current.state!=="queued") fail("Only queued offline mutations can receive a sync outcome.");
  const source=strictRecord(response,["operationId","outcome","serverVersion","processedAt","receiptId","reason"],["operationId","outcome","serverVersion","processedAt","receiptId"],"sync response");
  if (source.operationId!==current.operationId) fail("Sync response operation ID does not match the queued mutation.");
  if (source.outcome!=="accepted" && source.outcome!=="conflict" && source.outcome!=="rejected") fail("Sync outcome is unsupported.");
  const serverVersion=positiveInteger(source.serverVersion,"serverVersion");
  if ((source.outcome==="accepted" || source.outcome==="conflict") && serverVersion<=(current.baseVersion as number)) fail("Accepted/conflict server version must be newer than the mutation base version.");
  const processedAt=timestamp(source.processedAt,"processedAt"),receiptId=identifier(source.receiptId,"receiptId");
  const reason=source.reason===undefined?undefined:source.reason;
  if (source.outcome!=="accepted" && (typeof reason!=="string" || reason.trim()!==reason || reason.length<1 || reason.length>500)) fail("Conflict/rejection outcomes require a bounded reason.");
  return Object.freeze({
    ...(current as unknown as OfflineMutationEnvelope),state:source.outcome==="accepted"?"acknowledged":source.outcome,
    serverVersion,processedAt,syncReceiptId:receiptId,...(typeof reason==="string"?{conflictReason:reason}:{})
  });
}
