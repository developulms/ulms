import { Injectable } from "@nestjs/common";
import { ClientSession, Document } from "mongodb";
import { MongoService } from "../database/mongo.service";

export interface PlatformAuthorizationPolicyRecord extends Document {
  readonly _id: string;
  readonly tenantId: string;
  readonly id: string;
  readonly effect: "ALLOW" | "DENY";
  readonly action: string;
  readonly resourceType: string;
  readonly status: "ACTIVE" | "DISABLED";
  readonly validFrom: Date;
  readonly validUntil: Date;
  readonly version: number;
  readonly createdAt: Date;
  readonly createdBy: string;
  readonly updatedAt: Date;
  readonly updatedBy: string;
}

@Injectable()
export class PlatformAuthorizationPolicyRepository {
  constructor(private readonly mongo: MongoService) {}

  async findPolicyVersion(tenantId: string, policyId: string, session: ClientSession): Promise<number> {
    const current = await this.mongo.db.collection("platform_authorization_policies").findOne(
      { tenantId, id: policyId }, { session, projection: { version: 1 } }
    );
    return typeof current?.version === "number" && Number.isSafeInteger(current.version) ? current.version : 0;
  }

  async insertApproval(approval: Document, session: ClientSession): Promise<void> {
    await this.mongo.db.collection("platform_authorization_policy_approvals").insertOne(approval, { session });
  }

  async findDecidableApproval(approvalId: string, actorId: string, now: Date, session: ClientSession): Promise<Document | null> {
    return this.mongo.db.collection("platform_authorization_policy_approvals").findOne(
      { approvalId, status: "PENDING", expiresAt: { $gt: now }, requestedBy: { $ne: actorId } },
      { session, projection: { _id: 0, approvalId: 1, payloadHash: 1, requestedBy: 1 } }
    );
  }

  async recordDecision(approvalId: string, actorId: string, decision: "APPROVED" | "REJECTED", now: Date, session: ClientSession): Promise<boolean> {
    const result = await this.mongo.db.collection("platform_authorization_policy_approvals").updateOne(
      { approvalId, status: "PENDING", expiresAt: { $gt: now }, requestedBy: { $ne: actorId } },
      { $set: { status: decision, decision, decidedBy: actorId, decidedAt: now } },
      { session }
    );
    return result.modifiedCount === 1;
  }

  async findExecutableApproval(approvalId: string, now: Date, session: ClientSession): Promise<Document | null> {
    return this.mongo.db.collection("platform_authorization_policy_approvals").findOne(
      { approvalId, status: "APPROVED", expiresAt: { $gt: now } },
      { session, projection: { _id: 0, approvalId: 1, policy: 1, payloadHash: 1, expectedVersion: 1, requestedBy: 1, decidedBy: 1 } }
    );
  }

  async applyPolicy(policy: {
    tenantId: string; id: string; effect: "ALLOW" | "DENY"; action: string;
    resourceType: string; status: "ACTIVE" | "DISABLED"; validFrom: Date; validUntil: Date;
  }, expectedVersion: number, actorId: string, now: Date, session: ClientSession): Promise<number | null> {
    const collection = this.mongo.db.collection<PlatformAuthorizationPolicyRecord>("platform_authorization_policies");
    const current = await collection.findOne(
      { tenantId: policy.tenantId, id: policy.id },
      { session, projection: { version: 1 } }
    );
    const currentVersion = typeof current?.version === "number" && Number.isSafeInteger(current.version) ? current.version : 0;
    if (currentVersion !== expectedVersion) return null;
    const version = expectedVersion + 1;
    if (!current) {
      await collection.insertOne({
        _id: policy.tenantId + ":" + policy.id,
        ...policy,
        version,
        createdAt: now,
        createdBy: actorId,
        updatedAt: now,
        updatedBy: actorId
      }, { session });
      return version;
    }
    const result = await collection.updateOne(
      { tenantId: policy.tenantId, id: policy.id, version: expectedVersion },
      {
        $set: {
          effect: policy.effect,
          action: policy.action,
          resourceType: policy.resourceType,
          status: policy.status,
          validFrom: policy.validFrom,
          validUntil: policy.validUntil,
          updatedAt: now,
          updatedBy: actorId
        },
        $inc: { version: 1 }
      },
      { session }
    );
    return result.modifiedCount === 1 ? version : null;
  }

  async markExecuted(approvalId: string, approverId: string, now: Date, session: ClientSession): Promise<boolean> {
    const result = await this.mongo.db.collection("platform_authorization_policy_approvals").updateOne(
      { approvalId, status: "APPROVED", expiresAt: { $gt: now }, decidedBy: approverId },
      { $set: { status: "EXECUTED", executedAt: now } },
      { session }
    );
    return result.modifiedCount === 1;
  }
}
