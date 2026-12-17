import { ForbiddenException, Injectable } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { SystemWorkerMongoService } from "./system-worker-mongo.service";
import { ClientSession, Document } from "mongodb";
import { SystemWorkerContextService } from "./system-worker-context.service";

export type SystemWorkerAuditOutcome = "started" | "succeeded" | "failed" | "cancelled";

export interface SystemWorkerAuditRecord extends Document {
  readonly _id: string;
  readonly actorType: "system-worker";
  readonly actorId: string;
  readonly action: string;
  readonly resourceType: string;
  readonly resourceId: string;
  readonly outcome: SystemWorkerAuditOutcome;
  readonly correlationId: string;
  readonly occurredAt: Date;
}

function isBoundedIdentifier(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 &&
    value.length <= 128 && value === value.trim();
}

/**
 * Append-only audit writer for privileged system-worker operations.
 * Database credentials for the worker runtime must be restricted to insert
 * on this collection; this service deliberately exposes no update/delete API.
 */
@Injectable()
export class SystemWorkerAuditService {
  constructor(
    private readonly mongo: SystemWorkerMongoService,
    private readonly workerContext: SystemWorkerContextService
  ) {}

  async append(
    action: string,
    resourceType: string,
    resourceId: string,
    outcome: SystemWorkerAuditOutcome,
    session?: ClientSession
  ): Promise<string> {
    const identity = this.workerContext.require();
    this.workerContext.assertPermission("audit.write");
    if (!isBoundedIdentifier(action) || !isBoundedIdentifier(resourceType) ||
        !isBoundedIdentifier(resourceId) ||
        !["started", "succeeded", "failed", "cancelled"].includes(outcome)) {
      throw new ForbiddenException("The system-worker audit record is invalid.");
    }

    const eventId = randomUUID();
    const record: SystemWorkerAuditRecord = Object.freeze({
      _id: eventId,
      actorType: "system-worker",
      actorId: identity.workerId,
      action,
      resourceType,
      resourceId,
      outcome,
      correlationId: identity.correlationId,
      occurredAt: new Date()
    });
    await this.mongo.db.collection<SystemWorkerAuditRecord>("platform_audit_events")
      .insertOne(record as SystemWorkerAuditRecord, session ? { session } : undefined);
    return eventId;
  }
}
