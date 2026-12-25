import { ConflictException, Injectable, NotFoundException, OnModuleInit } from "@nestjs/common";
import { Document, UpdateFilter } from "mongodb";
import { isDeepStrictEqual } from "node:util";
import { MongoService } from "../database/mongo.service";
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
  lease?: { workerId: string; fencingToken: number; expiresAt: string };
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

@Injectable()
export class MacDeploymentOperationService implements OnModuleInit {
  private collection: TenantMongoCollection<DeploymentOperation> | null = null;

  constructor(private readonly mongo: MongoService, private readonly tenantCollections: TenantMongoCollectionFactory) {}

  async onModuleInit(): Promise<void> {
    if (!this.mongo.isConnected) return;
    this.collection = this.tenantCollections.forCollection<DeploymentOperation>("mac_deployment_operations");
  }

  private get store(): TenantMongoCollection<DeploymentOperation> {
    if (!this.collection) throw new Error("MAC deployment persistence is unavailable; configure MONGODB_URI.");
    return this.collection;
  }

  async create(input: CreateDeploymentOperation): Promise<DeploymentOperation> {
    if (!input || !input.payload || typeof input.payload !== "object" || Array.isArray(input.payload) ||
        Object.keys(input).some(key => !["operationId", "tenantId", "idempotencyKey", "actorId", "occurredAt", "reason", "payload"].includes(key))) {
      throw new ConflictException("Invalid deployment operation request.");
    }
    const record: DeploymentOperation = {
      operationId: input.operationId,
      tenantId: input.tenantId,
      state: "requested",
      version: 0,
      idempotencyKey: input.idempotencyKey,
      createdAt: input.occurredAt,
      updatedAt: input.occurredAt,
      payload: input.payload,
      history: [{ from: null, to: "requested", actorId: input.actorId, occurredAt: input.occurredAt, reason: input.reason, version: 0 }]
    };
    try {
      await this.store.insertOne(record);
      return record;
    } catch (error) {
      if (error && typeof error === "object" && "code" in error && error.code === 11000) {
        // An exact retry with the same tenant-scoped key and intent is safe to replay.
        // Reusing the key for a different operation remains a conflict.
        const existing = await this.store.findOne({ tenantId: input.tenantId, idempotencyKey: input.idempotencyKey });
        const initial = existing?.history?.[0];
        const sameIntent = existing !== null && existing !== undefined &&
          existing.operationId === input.operationId &&
          existing.tenantId === input.tenantId &&
          existing.createdAt === input.occurredAt &&
          initial?.actorId === input.actorId &&
          initial?.occurredAt === input.occurredAt &&
          initial?.reason === input.reason &&
          isDeepStrictEqual(existing.payload, input.payload);
        if (sameIntent) return existing;
        throw new ConflictException("Operation ID or tenant idempotency key already exists with a different intent.");
      }
      throw error;
    }
  }

  async get(tenantId: string, operationId: string): Promise<DeploymentOperation> {
    const operation = await this.store.findOne({ tenantId, operationId });
    if (!operation) throw new NotFoundException("Deployment operation not found.");
    return operation;
  }

  async transition(tenantId: string, operationId: string, request: Record<string, any>, trustedContext: Record<string, any>): Promise<DeploymentOperation> {
    const operation = await this.get(tenantId, operationId);
    // MongoDB adds the persistence-only _id field; pass only the domain envelope
    // into the strict transition policy so storage metadata cannot affect policy.
    const policyOperation = {
      operationId: operation.operationId,
      tenantId: operation.tenantId,
      state: operation.state,
      version: operation.version,
      idempotencyKey: operation.idempotencyKey,
      createdAt: operation.createdAt,
      updatedAt: operation.updatedAt,
      lease: operation.lease,
      payload: operation.payload,
      history: operation.history
    };
    const decision = evaluateDeploymentOperationTransition(policyOperation, request, { ...trustedContext, tenantId });
    if (!decision.allowed) throw new ConflictException(decision.code);
    const result = await this.store.updateOne(
      { tenantId, operationId, state: operation.state, version: operation.version, idempotencyKey: operation.idempotencyKey },
      ({ $set: { state: request.targetState, updatedAt: request.occurredAt }, $inc: { version: 1 },
        $push: { history: { from: operation.state, to: request.targetState, actorId: request.actorId, occurredAt: request.occurredAt, reason: request.reason, version: operation.version + 1 } } } as unknown as UpdateFilter<DeploymentOperation>)
    );
    if (result.modifiedCount !== 1) throw new ConflictException("Deployment operation changed concurrently; reload and retry.");
    return this.get(tenantId, operationId);
  }

  async claimLease(tenantId: string, operationId: string, proposedLease: { workerId: string; fencingToken: number; expiresAt: string }, asOf: string, expectedFencingToken: number): Promise<DeploymentOperation> {
    const operation = await this.get(tenantId, operationId);
    const decision = evaluateDeploymentWorkerLease(operation.lease ?? null, proposedLease, { asOf, expectedFencingToken });
    if (!decision.allowed) throw new ConflictException(decision.code);
    const leaseFilter: Document = expectedFencingToken === 0
      ? { lease: { $exists: false } }
      : { "lease.fencingToken": expectedFencingToken };
    const result = await this.store.updateOne(
      { tenantId, operationId, state: "queued", version: operation.version, ...leaseFilter },
      { $set: { lease: proposedLease, updatedAt: asOf }, $inc: { version: 1 } }
    );
    if (result.modifiedCount !== 1) throw new ConflictException("Worker lease was claimed or operation changed concurrently.");
    return this.get(tenantId, operationId);
  }
}
