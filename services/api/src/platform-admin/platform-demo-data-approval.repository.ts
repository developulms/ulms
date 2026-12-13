import { Injectable } from "@nestjs/common";
import { ClientSession, Document } from "mongodb";
import { MongoService } from "../database/mongo.service";

@Injectable()
export class PlatformDemoDataApprovalRepository {
  constructor(private readonly mongo: MongoService) {}

  async listPending(now: Date, actorId: string, session: ClientSession): Promise<Document[]> {
    return this.mongo.db.collection("platform_demo_data_approvals").find({
      status: "PENDING", expiresAt: { $gt: now }, requestedBy: { $ne: actorId }
    }, {
      session,
      projection: { _id: 0, approvalId: 1, action: 1, datasetId: 1, requestedBy: 1, requestedAt: 1, expiresAt: 1 },
      sort: { requestedAt: 1 }, limit: 100, maxTimeMS: 5000
    }).toArray();
  }

  async findDatasetState(datasetId: string, session: ClientSession): Promise<Document | null> {
    // Match the supplied identifier as a literal scalar value, never as a MongoDB query fragment.
    if (typeof datasetId !== "string" ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(datasetId)) {
      throw new TypeError("A validated demo dataset UUID is required.");
    }
    return this.mongo.db.collection("platform_demo_datasets").findOne(
      { datasetId: { $eq: datasetId } }, { session, projection: { enabled: 1, hidden: 1 } }
    );
  }

  async insertApproval(approval: Document, session: ClientSession): Promise<void> {
    await this.mongo.db.collection("platform_demo_data_approvals").insertOne(approval, { session });
  }

  async findOwnApproval(approvalId: string, actorId: string, session: ClientSession): Promise<Document | null> {
    return this.mongo.db.collection("platform_demo_data_approvals").findOne(
      { approvalId, requestedBy: actorId },
      { session, projection: { _id: 0, approvalId: 1, action: 1, datasetId: 1, status: 1, requestedAt: 1, expiresAt: 1, decidedAt: 1, decidedBy: 1, decision: 1 } }
    );
  }

  async expireOwnApproval(approvalId: string, actorId: string, now: Date, session: ClientSession): Promise<void> {
    await this.mongo.db.collection("platform_demo_data_approvals").updateOne(
      { approvalId, requestedBy: actorId, status: "PENDING", expiresAt: { $lte: now } },
      { $set: { status: "EXPIRED" } }, { session }
    );
  }

  async findDecidableApproval(approvalId: string, actorId: string, now: Date, session: ClientSession): Promise<Document | null> {
    return this.mongo.db.collection("platform_demo_data_approvals").findOne(
      { approvalId, status: "PENDING", expiresAt: { $gt: now }, requestedBy: { $ne: actorId } },
      { session, projection: { _id: 1 } }
    );
  }

  async recordDecision(approvalId: string, actorId: string, decision: "APPROVED" | "REJECTED", now: Date, session: ClientSession): Promise<boolean> {
    const result = await this.mongo.db.collection("platform_demo_data_approvals").updateOne(
      { approvalId, status: "PENDING", expiresAt: { $gt: now }, requestedBy: { $ne: actorId } },
      { $set: { status: decision, decision, decidedBy: actorId, decidedAt: now } },
      { session }
    );
    return result.modifiedCount === 1;
  }
  async findApprovedOwnApproval(approvalId: string, requesterId: string, now: Date, session: ClientSession): Promise<Document | null> {
    return this.mongo.db.collection("platform_demo_data_approvals").findOne(
      { approvalId, requestedBy: requesterId, status: "APPROVED", expiresAt: { $gt: now } },
      { session, projection: { _id: 0, approvalId: 1, action: 1, datasetId: 1, dataset: 1, requestedBy: 1, decidedBy: 1, decision: 1, expiresAt: 1 } }
    );
  }

  async insertDataset(dataset: Document, session: ClientSession): Promise<void> {
    await this.mongo.db.collection("platform_demo_datasets").insertOne(dataset, { session });
  }

  async transitionDataset(datasetId: string, action: "enable" | "disable" | "hide" | "unhide", actorId: string, now: Date, session: ClientSession): Promise<boolean> {
    const expected = action === "enable" ? { enabled: false }
      : action === "disable" ? { enabled: true }
      : action === "hide" ? { hidden: false } : { hidden: true };
    const changed = action === "enable" ? { enabled: true }
      : action === "disable" ? { enabled: false }
      : action === "hide" ? { hidden: true } : { hidden: false };
    const result = await this.mongo.db.collection("platform_demo_datasets").updateOne(
      { datasetId, environment: { $in: ["TEST", "SANDBOX"] }, ...expected },
      { $set: { ...changed, updatedAt: now, updatedBy: actorId } }, { session }
    );
    return result.modifiedCount === 1;
  }

  async removeDataset(datasetId: string, session: ClientSession): Promise<boolean> {
    const result = await this.mongo.db.collection("platform_demo_datasets").deleteOne(
      { datasetId, environment: { $in: ["TEST", "SANDBOX"] }, enabled: false, hidden: true }, { session }
    );
    return result.deletedCount === 1;
  }

  async markExecuted(approvalId: string, requesterId: string, now: Date, session: ClientSession): Promise<boolean> {
    const result = await this.mongo.db.collection("platform_demo_data_approvals").updateOne(
      { approvalId, requestedBy: requesterId, status: "APPROVED", expiresAt: { $gt: now }, decidedBy: { $ne: requesterId } },
      { $set: { status: "EXECUTED", executedAt: now, executedBy: requesterId } }, { session }
    );
    return result.modifiedCount === 1;
  }

}
