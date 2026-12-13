import { Injectable } from "@nestjs/common";
import { ClientSession, Document } from "mongodb";
import { MongoService } from "../database/mongo.service";

export interface PlatformAdminGrantRecord extends Document {
  readonly actorId: string;
  readonly permission: string;
  readonly status: "ACTIVE" | "SUSPENDED" | "REVOKED";
  readonly validFrom: Date;
  readonly validUntil: Date;
  readonly grantedBy: string;
  readonly grantReference: string;
}

export interface PlatformAdminAuditRecord extends Document {
  readonly schemaVersion: 1;
  readonly eventId: string;
  readonly occurredAt: Date;
  readonly action: "platform.admin_action";
  readonly outcome: "SUCCESS" | "DENIED";
  readonly actorId: string;
  readonly operation: "platform.grant.read";
  readonly targetType: "identity";
  readonly targetId: "platform-admin-grant-inventory";
  readonly requestId?: string;
  readonly integrityHash: string;
}

@Injectable()
export class PlatformAdminGrantInventoryRepository {
  constructor(private readonly mongo: MongoService) {}

  async hasActiveGrant(actorId: string, now: Date, session: ClientSession): Promise<boolean> {
    const grant = await this.mongo.db.collection("platform_admin_grants").findOne({
      actorId,
      permission: "platform.grant.manage",
      status: "ACTIVE",
      validFrom: { $lte: now },
      validUntil: { $gt: now }
    }, { session, projection: { _id: 1 } });
    return grant !== null;
  }

  async list(offset: number, limit: number, session: ClientSession): Promise<PlatformAdminGrantRecord[]> {
    return this.mongo.db.collection<PlatformAdminGrantRecord>("platform_admin_grants")
      .find({}, {
        session,
        projection: {
          _id: 0, actorId: 1, permission: 1, status: 1, validFrom: 1,
          validUntil: 1, grantedBy: 1, grantReference: 1
        }
      })
      .sort({ validFrom: -1, grantReference: 1 })
      .skip(offset)
      .limit(limit)
      .toArray();
  }

  async appendAudit(event: PlatformAdminAuditRecord, session: ClientSession): Promise<void> {
    await this.mongo.db.collection<PlatformAdminAuditRecord>("platform_audit_events")
      .insertOne(event, { session });
  }
}
