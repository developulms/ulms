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
    const datasets = this.mongo.db.collection("platform_demo_datasets");
    const boundedCount = (filter: Document) => datasets.countDocuments(filter, {
      session, limit: 100_001, maxTimeMS: 5_000
    });
    const [total, enabled, disabled, hidden, visible, test, sandbox] = await Promise.all([
      boundedCount({}),
      boundedCount({ enabled: true }),
      boundedCount({ enabled: false }),
      boundedCount({ hidden: true }),
      boundedCount({ hidden: false }),
      boundedCount({ environment: "TEST" }),
      boundedCount({ environment: "SANDBOX" })
    ]);
    return { total, enabled, disabled, hidden, visible, test, sandbox };
  }

  async platformAdminActionCounts(since: Date, session: ClientSession): Promise<MadActionCounts> {
    const audit = this.mongo.db.collection("platform_audit_events");
    const boundedCount = (outcomes: string[]) => audit.countDocuments({
      actorType: "platform-admin",
      occurredAt: { $gte: since },
      outcome: { $in: outcomes }
    }, { session, limit: 100_001, maxTimeMS: 5_000 });
    const [success, denied, failure] = await Promise.all([
      boundedCount(["SUCCESS", "success"]),
      boundedCount(["DENIED", "denied"]),
      boundedCount(["FAILURE", "failure"])
    ]);
    return { success, denied, failure };
  }

  async tenantLifecycleCounts(session: ClientSession): Promise<{ total: number; provisioning: number; active: number; suspended: number; archived: number }> {
    const tenants = this.mongo.db.collection("tenant_registry");
    const count = (status?: string) => tenants.countDocuments(
      status ? { status } : {},
      { session, limit: 100_001, maxTimeMS: 5_000 }
    );
    const [total, provisioning, active, suspended, archived] = await Promise.all([
      count(), count("provisioning"), count("active"), count("suspended"), count("archived")
    ]);
    return { total, provisioning, active, suspended, archived };
  }

  async countRecentlyCreatedTenants(since: Date, session: ClientSession): Promise<number> {
    return this.mongo.db.collection("tenant_registry").countDocuments(
      { createdAt: { $gte: since } },
      { session, limit: 100_001, maxTimeMS: 5_000 }
    );
  }

  /** Counts recorded projection events only; it is not a proxy for all tenant activity. */
  async countRecordedTenantActivityEvents(since: Date, session: ClientSession): Promise<number> {
    return this.mongo.db.collection("tenant_activity_events").countDocuments(
      { occurredAt: { $gte: since } },
      { session, limit: 1_000_001, maxTimeMS: 5_000 }
    );
  }

  async appendAudit(event: Document, session: ClientSession): Promise<void> {
    await this.mongo.db.collection("platform_audit_events").insertOne(event, { session });
  }
}
