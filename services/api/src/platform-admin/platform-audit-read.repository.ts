import { Injectable } from "@nestjs/common";
import { ClientSession, Document } from "mongodb";
import { MongoService } from "../database/mongo.service";

export interface PlatformAuditReadRecord extends Document {
  readonly _id: string;
  readonly schemaVersion?: number;
  readonly eventId?: string;
  readonly occurredAt: Date;
  readonly actorType: string;
  readonly actorId: string;
  readonly action: string;
  readonly outcome: string;
  readonly resourceType: string;
  readonly resourceId: string;
  readonly correlationId: string;
  readonly operation?: string;
  readonly targetType?: string;
  readonly targetId?: string;
  readonly requestId?: string;
  readonly reasonCode?: string;
  readonly integrityHash?: string;
}

@Injectable()
export class PlatformAuditReadRepository {
  constructor(private readonly mongo: MongoService) {}

  async hasGrant(actorId: string, permission: "audit.read" | "audit.export", now: Date, session: ClientSession): Promise<boolean> {
    return (await this.mongo.db.collection("platform_admin_grants").findOne({
      actorId, permission, status: "ACTIVE", validFrom: { $lte: now }, validUntil: { $gt: now }
    }, { session, projection: { _id: 1 } })) !== null;
  }

  async list(input: {
    from: Date; to: Date; cursor?: { occurredAt: Date; id: string }; limit: number; offset?: number;
  }, session: ClientSession): Promise<PlatformAuditReadRecord[]> {
    const dateFilter = { occurredAt: { $gte: input.from, $lte: input.to } };
    const filter = input.cursor ? {
      $and: [
        dateFilter,
        { $or: [
          { occurredAt: { $lt: input.cursor.occurredAt } },
          { occurredAt: input.cursor.occurredAt, _id: { $lt: input.cursor.id } }
        ] }
      ]
    } : dateFilter;
    return this.mongo.db.collection<PlatformAuditReadRecord>("platform_audit_events").find(filter, {
      session,
      projection: {
        _id: 1, schemaVersion: 1, eventId: 1, occurredAt: 1, actorType: 1, actorId: 1,
        action: 1, outcome: 1, resourceType: 1, resourceId: 1, correlationId: 1,
        operation: 1, targetType: 1, targetId: 1, requestId: 1, reasonCode: 1, integrityHash: 1
      }
    }).sort({ occurredAt: -1, _id: -1 }).skip(input.offset ?? 0).limit(input.limit + 1).toArray();
  }

  async appendAudit(event: Document, session: ClientSession): Promise<void> {
    await this.mongo.db.collection("platform_audit_events").insertOne(event, { session });
  }
}
