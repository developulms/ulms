import { Injectable } from "@nestjs/common";
import { ClientSession, Document } from "mongodb";
import { MongoService } from "../database/mongo.service";

export interface MadDemoDatasetCounts extends Document { total: number; enabled: number; disabled: number; hidden: number; visible: number; test: number; sandbox: number; }
export interface MadActionCounts extends Document { success: number; denied: number; failure: number; }

/** Bounded, aggregate-only read model for the Master Admin Dashboard. */
@Injectable()
export class MadOverviewRepository {
  constructor(private readonly mongo: MongoService) {}

  async countActivePlatformGrants(now: Date, session: ClientSession): Promise<number> {
    return this.mongo.db.collection("platform_admin_grants").countDocuments(
      { status: "ACTIVE", validFrom: { $lte: now }, validUntil: { $gt: now } },
      { session, limit: 100_001, maxTimeMS: 5_000 }
    );
  }

  async countPendingApprovals(now: Date, actorId: string, session: ClientSession): Promise<number> {
    return this.mongo.db.collection("platform_demo_data_approvals").countDocuments(
      { status: "PENDING", expiresAt: { $gt: now }, requestedBy: { $ne: actorId } },
      { session, limit: 100_001, maxTimeMS: 5_000 }
    );
  }

  async countActiveTenantMemberships(session: ClientSession): Promise<number> {
    return this.mongo.db.collection("tenant_memberships").countDocuments(
      { status: "active" }, { session, limit: 1_000_001, maxTimeMS: 5_000 }
    );
  }

  async demoDatasetCounts(session: ClientSession): Promise<MadDemoDatasetCounts> {
    const rows = await this.mongo.db.collection("platform_demo_datasets").aggregate<MadDemoDatasetCounts>([
      { $group: {
        _id: null, total: { $sum: 1 },
        enabled: { $sum: { $cond: [{ $eq: ["$enabled", true] }, 1, 0] } },
        disabled: { $sum: { $cond: [{ $eq: ["$enabled", false] }, 1, 0] } },
        hidden: { $sum: { $cond: [{ $eq: ["$hidden", true] }, 1, 0] } },
        visible: { $sum: { $cond: [{ $eq: ["$hidden", false] }, 1, 0] } },
        test: { $sum: { $cond: [{ $eq: ["$environment", "TEST"] }, 1, 0] } },
        sandbox: { $sum: { $cond: [{ $eq: ["$environment", "SANDBOX"] }, 1, 0] } }
      } },
      { $project: { _id: 0, total: 1, enabled: 1, disabled: 1, hidden: 1, visible: 1, test: 1, sandbox: 1 } }
    ], { session, maxTimeMS: 5_000 }).toArray();
    return rows[0] ?? { total: 0, enabled: 0, disabled: 0, hidden: 0, visible: 0, test: 0, sandbox: 0 };
  }

  async platformAdminActionCounts(since: Date, session: ClientSession): Promise<MadActionCounts> {
    const rows = await this.mongo.db.collection("platform_audit_events").aggregate<MadActionCounts>([
      { $match: { actorType: "platform-admin", occurredAt: { $gte: since } } },
      { $group: {
        _id: null,
        success: { $sum: { $cond: [{ $in: ["$outcome", ["SUCCESS", "success"]] }, 1, 0] } },
        denied: { $sum: { $cond: [{ $in: ["$outcome", ["DENIED", "denied"]] }, 1, 0] } },
        failure: { $sum: { $cond: [{ $in: ["$outcome", ["FAILURE", "failure"]] }, 1, 0] } }
      } },
      { $project: { _id: 0, success: 1, denied: 1, failure: 1 } }
    ], { session, maxTimeMS: 5_000 }).toArray();
    return rows[0] ?? { success: 0, denied: 0, failure: 0 };
  }

  async appendAudit(event: Document, session: ClientSession): Promise<void> {
    await this.mongo.db.collection("platform_audit_events").insertOne(event, { session });
  }
}
