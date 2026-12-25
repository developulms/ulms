import { Injectable } from "@nestjs/common";
import { Collection, Document, UpdateFilter } from "mongodb";
import { SystemWorkerAuditService } from "../system-workers/system-worker-audit.service";
import { SystemWorkerContextService } from "../system-workers/system-worker-context.service";
import { SystemWorkerMongoService } from "../system-workers/system-worker-mongo.service";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollection, TenantOwnedDocument } from "../tenancy/tenant-mongo-collection";
import { evaluateDeploymentWorkerLease, evaluateDeploymentWorkerLeaseRenewal } from "./deployment-operation-policy";

interface MacQueuedOperation extends TenantOwnedDocument {
  operationId: string;
  state: string;
  version: number;
  createdAt: string;
  updatedAt: string;
  lease?: { workerId: string; fencingToken: number; expiresAt: string };
}

interface QueueCandidate {
  readonly tenantId: string;
  readonly operationId: string;
  readonly version: number;
  readonly lease?: { workerId: string; fencingToken: number; expiresAt: string };
}

export interface MacDeploymentLeaseClaim {
  readonly tenantId: string;
  readonly operationId: string;
  readonly version: number;
  readonly workerId: string;
  readonly fencingToken: number;
  readonly expiresAt: string;
}

/**
 * Privileged cross-tenant queue discovery with tenant-scoped operation access.
 *
 * The system-worker MongoDB identity may read only the minimal queue envelope
 * across tenants. Every operation read/write after discovery is wrapped in
 * TenantMongoCollection under an AsyncLocalStorage tenant context. This class
 * claims leases only; it does not execute provider side effects.
 */
@Injectable()
export class MacDeploymentQueueRepository {
  constructor(
    private readonly workerMongo: SystemWorkerMongoService,
    private readonly workerContext: SystemWorkerContextService,
    private readonly tenantContext: TenantContextService,
    private readonly audit: SystemWorkerAuditService
  ) {}

  async claimQueuedBatch(limit = 10, leaseDurationMs = 120_000): Promise<readonly MacDeploymentLeaseClaim[]> {
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      throw new Error("MAC queue claim limit must be between 1 and 100.");
    }
    if (!Number.isInteger(leaseDurationMs) || leaseDurationMs < 10_000 || leaseDurationMs > 300_000) {
      throw new Error("MAC worker lease duration must be between 10 seconds and 5 minutes.");
    }

    const identity = this.workerContext.require();
    this.workerContext.assertPermission("mac.operations.discover");
    this.workerContext.assertPermission("mac.operations.claim");
    this.workerContext.assertPermission("audit.write");

    const collection = this.workerMongo.db.collection<MacQueuedOperation>("mac_deployment_operations");
    const action = "mac.queue.claim";
    const resourceId = identity.correlationId;
    await this.audit.append(action, "mac-queue-batch", resourceId, "started");

    try {
      const candidates = await collection.find(
        { state: "queued" },
        { projection: { _id: 0, tenantId: 1, operationId: 1, version: 1, lease: 1 } }
      ).sort({ createdAt: 1, operationId: 1 }).limit(limit).toArray();

      const claims: MacDeploymentLeaseClaim[] = [];
      for (const candidate of candidates as unknown as QueueCandidate[]) {
        // Reject malformed cross-tenant envelopes before opening a tenant context.
        // This keeps untrusted queue metadata from creating arbitrary contexts or
        // turning one malformed record into a batch-wide failure.
        if (typeof candidate.tenantId !== "string" ||
            !/^[A-Za-z0-9][A-Za-z0-9._:@/-]{0,127}$/.test(candidate.tenantId) ||
            typeof candidate.operationId !== "string" ||
            !/^[A-Za-z0-9][A-Za-z0-9._:-]{7,127}$/.test(candidate.operationId) ||
            !Number.isSafeInteger(candidate.version) || candidate.version < 0) continue;

        const claim = await this.tenantContext.run(
          { tenantId: candidate.tenantId, subjectId: identity.workerId },
          async () => {
            const tenantCollection = new TenantMongoCollection<MacQueuedOperation>(collection, this.tenantContext);
            const current = await tenantCollection.findOne({ operationId: candidate.operationId, state: "queued" });
            if (!current || current.version !== candidate.version) return null;

            const asOf = new Date();
            const asOfIso = asOf.toISOString();
            const currentLease = current.lease ?? null;
            const expectedFencingToken = currentLease?.fencingToken ?? 0;
            const proposedLease = {
              workerId: identity.workerId,
              fencingToken: expectedFencingToken + 1,
              expiresAt: new Date(asOf.getTime() + leaseDurationMs).toISOString()
            };
            const decision = evaluateDeploymentWorkerLease(currentLease, proposedLease, {
              asOf: asOfIso,
              expectedFencingToken
            });
            if (!decision.allowed) return null;

            const leaseFilter: Document = currentLease === null
              ? { lease: { $exists: false } }
              : {
                  "lease.fencingToken": expectedFencingToken,
                  "lease.expiresAt": { $lte: asOfIso }
                };
            const update = await tenantCollection.updateOne(
              { operationId: current.operationId, state: "queued", version: current.version, ...leaseFilter },
              {
                $set: { lease: proposedLease, updatedAt: asOfIso },
                $inc: { version: 1 }
              } as UpdateFilter<MacQueuedOperation>
            );
            if (update.modifiedCount !== 1) return null;

            return Object.freeze({
              tenantId: candidate.tenantId,
              operationId: current.operationId,
              version: current.version + 1,
              workerId: identity.workerId,
              fencingToken: proposedLease.fencingToken,
              expiresAt: proposedLease.expiresAt
            });
          }
        );
        if (claim) claims.push(claim);
      }

      await this.audit.append(action, "mac-queue-batch", resourceId, "succeeded");
      return Object.freeze(claims);
    } catch (error) {
      try {
        await this.audit.append(action, "mac-queue-batch", resourceId, "failed");
      } catch (auditError) {
        throw new AggregateError([error, auditError], "MAC queue discovery failed and its failure audit could not be recorded.");
      }
      throw error;
    }
  }

  async renewLease(
    claim: MacDeploymentLeaseClaim,
    leaseDurationMs = 120_000
  ): Promise<MacDeploymentLeaseClaim> {
    if (!Number.isInteger(leaseDurationMs) || leaseDurationMs < 10_000 || leaseDurationMs > 300_000) {
      throw new Error("MAC worker lease duration must be between 10 seconds and 5 minutes.");
    }
    if (!claim || typeof claim.tenantId !== "string" || typeof claim.operationId !== "string" ||
        typeof claim.workerId !== "string" || !Number.isSafeInteger(claim.version) ||
        !Number.isSafeInteger(claim.fencingToken) || claim.fencingToken < 1) {
      throw new Error("A valid MAC deployment lease claim is required.");
    }

    const identity = this.workerContext.require();
    this.workerContext.assertPermission("mac.operations.renew");
    this.workerContext.assertPermission("audit.write");
    if (identity.workerId !== claim.workerId) {
      throw new Error("A worker may renew only its own MAC deployment lease.");
    }

    const action = "mac.queue.lease.renew";
    await this.audit.append(action, claim.operationId, identity.correlationId, "started");
    try {
      const renewed = await this.tenantContext.run(
        { tenantId: claim.tenantId, subjectId: identity.workerId },
        async () => {
          const collection = this.workerMongo.db.collection<MacQueuedOperation>("mac_deployment_operations");
          const tenantCollection = new TenantMongoCollection<MacQueuedOperation>(collection, this.tenantContext);
          const current = await tenantCollection.findOne({
            operationId: claim.operationId,
            state: { $in: ["queued", "executing", "verifying"] }
          });
          if (!current || current.version !== claim.version || !current.lease) {
            throw new Error("MAC deployment lease is stale or no longer active.");
          }
          const asOf = new Date();
          const asOfIso = asOf.toISOString();
          const proposedLease = {
            workerId: claim.workerId,
            fencingToken: claim.fencingToken,
            expiresAt: new Date(asOf.getTime() + leaseDurationMs).toISOString()
          };
          const decision = evaluateDeploymentWorkerLeaseRenewal(current.lease, proposedLease, { asOf: asOfIso });
          if (!decision.allowed) throw new Error(decision.code);

          const update = await tenantCollection.updateOne(
            {
              operationId: claim.operationId,
              state: { $in: ["queued", "executing", "verifying"] },
              version: claim.version,
              "lease.workerId": claim.workerId,
              "lease.fencingToken": claim.fencingToken,
              "lease.expiresAt": current.lease.expiresAt
            },
            {
              $set: { lease: proposedLease, updatedAt: asOfIso },
              $inc: { version: 1 }
            } as UpdateFilter<MacQueuedOperation>
          );
          if (update.modifiedCount !== 1) throw new Error("MAC deployment lease renewal lost a concurrency race.");
          return Object.freeze({
            tenantId: claim.tenantId,
            operationId: claim.operationId,
            version: claim.version + 1,
            workerId: claim.workerId,
            fencingToken: claim.fencingToken,
            expiresAt: proposedLease.expiresAt
          });
        }
      );
      await this.audit.append(action, claim.operationId, identity.correlationId, "succeeded");
      return renewed;
    } catch (error) {
      try {
        await this.audit.append(action, claim.operationId, identity.correlationId, "failed");
      } catch (auditError) {
        throw new AggregateError([error, auditError], "MAC lease renewal failed and its failure audit could not be recorded.");
      }
      throw error;
    }
  }

}
