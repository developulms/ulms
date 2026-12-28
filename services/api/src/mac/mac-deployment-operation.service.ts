import {
  ConflictException, ForbiddenException, Injectable, NotFoundException, OnModuleInit
} from "@nestjs/common";
import { Document, UpdateFilter } from "mongodb";
import { types as utilTypes } from "node:util";
import { MongoService } from "../database/mongo.service";
import { OutboxWriter } from "../events/outbox-writer";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import { TenantMongoCollection } from "../tenancy/tenant-mongo-collection";
import { evaluateDeploymentOperationTransition, evaluateDeploymentWorkerLease } from "./deployment-operation-policy";

interface DeploymentOperation extends Document {
  operationId: string;
  tenantId: string;
  state: string;
  version: number;
  idempotencyKey: string;
  createdAt: string;
  updatedAt: string;
  payload: Record<string, unknown>;
  lease?: { workerId: string; fencingToken: number; expiresAt: string };
  leaseHistory?: Array<{ workerId: string; fencingToken: number; claimedAt: string; expiresAt: string; previousFencingToken: number }>;
  history: Array<{ from: string | null; to: string; actorId: string; occurredAt: string; reason: string; version: number }>;
}

export interface CreateDeploymentOperation {
  operationId: string;
  tenantId: string;
  idempotencyKey: string;
  actorId: string;
  occurredAt: string;
  reason: string;
  payload: Record<string, unknown>;
}

const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{7,127}$/;
const SAFE_ACTOR = /^[A-Za-z0-9][A-Za-z0-9._:@/-]{0,127}$/;
const BLOCKED_KEYS = new Set(["__proto__", "prototype", "constructor"]);

function iso(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value)) return false;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) &&
    new Date(timestamp).toISOString().replace(/\.000Z$/, "Z") === value.replace(/\.000Z$/, "Z");
}

function snapshotRecord(value: unknown, allowed: readonly string[], required: readonly string[]): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value) || utilTypes.isProxy(value)) {
    throw new ConflictException("Deployment operation input must be a plain data object.");
  }
  try {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) throw new Error("prototype");
    const keys = Reflect.ownKeys(value);
    if (keys.some(key => typeof key !== "string" || !allowed.includes(key))) throw new Error("keys");
    const result: Record<string, unknown> = Object.create(null);
    for (const key of keys as string[]) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || descriptor.enumerable !== true || !("value" in descriptor)) throw new Error("descriptor");
      result[key] = descriptor.value;
    }
    if (required.some(key => !Object.prototype.hasOwnProperty.call(result, key))) throw new Error("required");
    return result;
  } catch {
    throw new ConflictException("Deployment operation input could not be safely inspected.");
  }
}

function snapshotPayload(value: unknown): Record<string, unknown> {
  let nodes = 0;
  const ancestors = new WeakSet<object>();
  const clone = (item: unknown, depth: number): unknown => {
    nodes += 1;
    if (nodes > 2_000 || depth > 10) throw new ConflictException("Deployment payload exceeds structural limits.");
    if (item === null || typeof item === "boolean") return item;
    if (typeof item === "string") {
      if (item.length > 4_096) throw new ConflictException("Deployment payload string exceeds its limit.");
      return item;
    }
    if (typeof item === "number") {
      if (!Number.isFinite(item)) throw new ConflictException("Deployment payload numbers must be finite.");
      return item;
    }
    if (!item || typeof item !== "object" || utilTypes.isProxy(item) || ancestors.has(item)) {
      throw new ConflictException("Deployment payload must contain safe JSON values only.");
    }
    ancestors.add(item);
    try {
      if (Array.isArray(item)) {
        if (Object.getPrototypeOf(item) !== Array.prototype || Reflect.ownKeys(item).length !== item.length + 1 || item.length > 500) {
          throw new ConflictException("Deployment payload arrays must be dense native arrays.");
        }
        const result: unknown[] = [];
        for (let index = 0; index < item.length; index += 1) {
          const descriptor = Object.getOwnPropertyDescriptor(item, String(index));
          if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) throw new ConflictException("Deployment payload arrays cannot contain accessors.");
          result.push(clone(descriptor.value, depth + 1));
        }
        return Object.freeze(result);
      }
      const prototype = Object.getPrototypeOf(item);
      if (prototype !== Object.prototype && prototype !== null) throw new ConflictException("Deployment payload objects must be plain records.");
      const keys = Reflect.ownKeys(item);
      if (keys.length > 100 || keys.some(key => typeof key !== "string")) throw new ConflictException("Deployment payload object contains too many or unsupported keys.");
      const result: Record<string, unknown> = Object.create(null);
      for (const key of keys as string[]) {
        if (!key || key.length > 128 || BLOCKED_KEYS.has(key)) throw new ConflictException("Deployment payload contains an unsupported key.");
        const descriptor = Object.getOwnPropertyDescriptor(item, key);
        if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) throw new ConflictException("Deployment payload cannot contain accessors.");
        result[key] = clone(descriptor.value, depth + 1);
      }
      return Object.freeze(result);
    } finally {
      ancestors.delete(item);
    }
  };
  const result = clone(value, 0);
  if (!result || typeof result !== "object" || Array.isArray(result)) throw new ConflictException("Deployment payload must be a JSON object.");
  if (Buffer.byteLength(JSON.stringify(result), "utf8") > 64 * 1024) throw new ConflictException("Deployment payload exceeds 64 KiB.");
  return result as Record<string, unknown>;
}

@Injectable()
export class MacDeploymentOperationService implements OnModuleInit {
  private collection: TenantMongoCollection<DeploymentOperation> | null = null;

  constructor(
    private readonly mongo: MongoService,
    private readonly tenantCollections: TenantMongoCollectionFactory,
    private readonly tenantContext: TenantContextService,
    private readonly outbox: OutboxWriter
  ) {}

  async onModuleInit(): Promise<void> {
    if (!this.mongo.isConnected) return;
    this.collection = this.tenantCollections.forCollection<DeploymentOperation>("mac_deployment_operations");
  }

  private get store(): TenantMongoCollection<DeploymentOperation> {
    if (!this.collection) throw new Error("MAC deployment persistence is unavailable; configure MONGODB_URI.");
    return this.collection;
  }

  private assertTenant(tenantId: string): { tenantId: string; subjectId: string } {
    const context = this.tenantContext.require();
    if (typeof tenantId !== "string" || tenantId !== context.tenantId) {
      throw new ForbiddenException("MAC deployment operations are restricted to the authenticated tenant.");
    }
    return { tenantId: context.tenantId, subjectId: context.subjectId };
  }

  private async appendEvent(
    session: import("mongodb").ClientSession,
    eventType: string,
    operation: Pick<DeploymentOperation, "operationId" | "state" | "version">,
    details: Record<string, unknown> = {}
  ): Promise<void> {
    await this.outbox.append({
      eventType,
      schemaVersion: 1,
      aggregateType: "mac_deployment_operation",
      aggregateId: operation.operationId,
      payload: { operationId: operation.operationId, state: operation.state, version: operation.version, ...details }
    }, session);
  }

  async create(input: CreateDeploymentOperation): Promise<DeploymentOperation> {
    const source = snapshotRecord(input, ["operationId","tenantId","idempotencyKey","actorId","occurredAt","reason","payload"],
      ["operationId","tenantId","idempotencyKey","actorId","occurredAt","reason","payload"]);
    const context = this.assertTenant(source.tenantId as string);
    if (source.actorId !== context.subjectId ||
        typeof source.operationId !== "string" || !ID.test(source.operationId) ||
        typeof source.idempotencyKey !== "string" || !ID.test(source.idempotencyKey) ||
        !iso(source.occurredAt) ||
        typeof source.reason !== "string" || source.reason.trim().length < 8 || source.reason.length > 500) {
      throw new ForbiddenException("MAC deployment operation identity or metadata is invalid.");
    }
    const payload = snapshotPayload(source.payload);
    const record: DeploymentOperation = {
      operationId: source.operationId as string,
      tenantId: context.tenantId,
      state: "requested",
      version: 0,
      idempotencyKey: source.idempotencyKey as string,
      createdAt: source.occurredAt as string,
      updatedAt: source.occurredAt as string,
      payload,
      history: [{ from: null, to: "requested", actorId: context.subjectId, occurredAt: source.occurredAt as string, reason: source.reason as string, version: 0 }]
    };
    try {
      await this.mongo.withTransaction(async session => {
        await this.store.insertOne(record, session);
        await this.appendEvent(session, "mac.deployment.operation.created", record);
      });
      return record;
    } catch (error) {
      if (error && typeof error === "object" && "code" in error && error.code === 11000) {
        const existing = await this.store.findOne({ tenantId: context.tenantId, idempotencyKey: record.idempotencyKey });
        const initial = existing?.history?.[0];
        const sameIntent = existing !== null && existing !== undefined &&
          existing.operationId === record.operationId && existing.createdAt === record.createdAt &&
          initial?.actorId === context.subjectId && initial?.reason === record.history[0].reason &&
          JSON.stringify(existing.payload) === JSON.stringify(record.payload);
        if (sameIntent) return existing;
        throw new ConflictException("Operation ID or tenant idempotency key already exists with a different intent.");
      }
      throw error;
    }
  }

  async get(tenantId: string, operationId: string): Promise<DeploymentOperation> {
    this.assertTenant(tenantId);
    if (typeof operationId !== "string" || !ID.test(operationId)) throw new NotFoundException("Deployment operation not found.");
    const operation = await this.store.findOne({ tenantId, operationId });
    if (!operation) throw new NotFoundException("Deployment operation not found.");
    return operation;
  }

  async transition(tenantId: string, operationId: string, request: unknown): Promise<DeploymentOperation> {
    const context = this.assertTenant(tenantId);
    const change = snapshotRecord(request, ["targetState","expectedVersion","idempotencyKey","occurredAt","reason"],
      ["targetState","expectedVersion","idempotencyKey","occurredAt","reason"]);
    if (typeof change.targetState !== "string" || !Number.isSafeInteger(change.expectedVersion) ||
        typeof change.idempotencyKey !== "string" || !ID.test(change.idempotencyKey) ||
        !iso(change.occurredAt) || typeof change.reason !== "string" || change.reason.trim().length < 8 || change.reason.length > 500) {
      throw new ConflictException("MAC deployment transition metadata is invalid.");
    }
    const operation = await this.get(tenantId, operationId);
    const policyOperation = {
      operationId: operation.operationId, tenantId: operation.tenantId, state: operation.state,
      version: operation.version, idempotencyKey: operation.idempotencyKey, createdAt: operation.createdAt,
      updatedAt: operation.updatedAt, lease: operation.lease, payload: operation.payload, history: operation.history
    };
    const policyRequest = { ...change, actorId: context.subjectId };
    const decision = evaluateDeploymentOperationTransition(policyOperation, policyRequest, {
      tenantId: context.tenantId, asOf: change.occurredAt
    });
    if (!decision.allowed) throw new ConflictException(decision.code);
    await this.mongo.withTransaction(async session => {
      const result = await this.store.updateOne(
        { tenantId, operationId, state: operation.state, version: operation.version, idempotencyKey: operation.idempotencyKey },
        ({ $set: { state: change.targetState, updatedAt: change.occurredAt },
          $inc: { version: 1 },
          $push: { history: { from: operation.state, to: change.targetState, actorId: context.subjectId,
            occurredAt: change.occurredAt, reason: change.reason, version: operation.version + 1 } } } as unknown as UpdateFilter<DeploymentOperation>),
        session
      );
      if (result.modifiedCount !== 1) throw new ConflictException("Deployment operation changed concurrently; reload and retry.");
      await this.appendEvent(session, "mac.deployment.operation.transitioned", {
        operationId, state: change.targetState as string, version: operation.version + 1
      });
    });
    return this.get(tenantId, operationId);
  }

  async claimLease(
    tenantId: string, operationId: string, proposedLease: unknown, asOf: string, expectedFencingToken: number
  ): Promise<DeploymentOperation> {
    const context = this.assertTenant(tenantId);
    const lease = snapshotRecord(proposedLease, ["workerId","fencingToken","expiresAt"], ["workerId","fencingToken","expiresAt"]);
    if (lease.workerId !== context.subjectId) throw new ForbiddenException("A worker may claim only its own MAC deployment lease.");
    const operation = await this.get(tenantId, operationId);
    const decision = evaluateDeploymentWorkerLease(operation.lease ?? null, lease, { asOf, expectedFencingToken });
    if (!decision.allowed) throw new ConflictException(decision.code);
    await this.mongo.withTransaction(async session => {
      const leaseFilter: Document = expectedFencingToken === 0
        ? { lease: { $exists: false } }
        : { "lease.fencingToken": expectedFencingToken };
      const result = await this.store.updateOne(
        { tenantId, operationId, state: "queued", version: operation.version, ...leaseFilter },
        {
          $set: { lease, updatedAt: asOf },
          $inc: { version: 1 },
          $push: { leaseHistory: {
            workerId: lease.workerId,
            fencingToken: lease.fencingToken,
            claimedAt: asOf,
            expiresAt: lease.expiresAt,
            previousFencingToken: expectedFencingToken
          } }
        } as unknown as UpdateFilter<DeploymentOperation>,
        session
      );
      if (result.modifiedCount !== 1) throw new ConflictException("Worker lease was claimed or operation changed concurrently.");
      await this.appendEvent(session, "mac.deployment.operation.lease-claimed", {
        operationId, state: operation.state, version: operation.version + 1
      }, {
        workerId: lease.workerId,
        fencingToken: lease.fencingToken,
        claimedAt: asOf,
        expiresAt: lease.expiresAt,
        previousFencingToken: expectedFencingToken
      });
    });
    return this.get(tenantId, operationId);
  }
}
