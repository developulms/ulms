import { ForbiddenException, Injectable, ServiceUnavailableException } from "@nestjs/common";
import { createHash, randomUUID } from "node:crypto";
import { MongoService } from "../database/mongo.service";
import { UlmsAuthenticatedPrincipal } from "../tenancy/tenant.types";
import { evaluatePlatformAdminStepUp } from "./platform-admin-step-up";
import { PlatformDemoDatasetRepository } from "./platform-demo-dataset.repository";

const DATASET_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface PlatformDemoDatasetSummary {
  readonly datasetId: string;
  readonly name: string;
  readonly environment: "TEST" | "SANDBOX";
  readonly enabled: boolean;
  readonly hidden: boolean;
  readonly recordCount: number;
}

@Injectable()
export class PlatformDemoDataInventoryService {
  constructor(
    private readonly mongo: MongoService,
    private readonly datasets: PlatformDemoDatasetRepository
  ) {}

  async list(input: {
    principal: UlmsAuthenticatedPrincipal | undefined;
    requestId?: string;
  }): Promise<PlatformDemoDatasetSummary[]> {
    const actorId = input.principal?.subjectId;
    if (typeof actorId !== "string" || !actorId.trim() || actorId.length > 256) {
      throw new ForbiddenException("A verified platform administrator identity is required.");
    }

    const now = new Date();
    const stepUp = evaluatePlatformAdminStepUp({
      principal: input.principal,
      requiredAcr: process.env.OIDC_PLATFORM_ADMIN_ACR,
      maxAgeSeconds: Number(process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS ?? 300),
      now
    });

    let result: { authorized: boolean; items: PlatformDemoDatasetSummary[] };
    try {
      result = await this.mongo.withTransaction(async (session) => {
        const grant = stepUp.allowed ? await this.mongo.db.collection("platform_admin_grants").findOne({
          actorId,
          permission: "platform.demo_data.manage",
          status: "ACTIVE",
          validFrom: { $lte: now },
          validUntil: { $gt: now }
        }, { session, projection: { _id: 1 } }) : null;
        const authorized = grant !== null;
        const rows = authorized ? await this.datasets.listInventory(session) : [];
        if (rows.length > 500) {
          throw new ServiceUnavailableException("Demo-data inventory exceeds the supported review limit.");
        }
        const items: PlatformDemoDatasetSummary[] = rows.map((row) => {
          if (!DATASET_ID.test(row.datasetId) || typeof row.name !== "string" ||
              row.name.trim().length === 0 || row.name.length > 120 ||
              (row.environment !== "TEST" && row.environment !== "SANDBOX") ||
              typeof row.enabled !== "boolean" || typeof row.hidden !== "boolean" ||
              !Number.isSafeInteger(row.recordCount) || row.recordCount < 0 ||
              row.recordCount > 10_000_000) {
            throw new ServiceUnavailableException("Demo-data inventory contains an invalid dataset manifest.");
          }
          return {
            datasetId: row.datasetId,
            name: row.name,
            environment: row.environment,
            enabled: row.enabled,
            hidden: row.hidden,
            recordCount: row.recordCount
          };
        });

        const requestId = typeof input.requestId === "string" &&
          input.requestId.length > 0 && input.requestId.length <= 128 &&
          input.requestId === input.requestId.trim() ? input.requestId : undefined;
        const payload = {
          _id: randomUUID(),
          schemaVersion: 1,
          eventId: randomUUID(),
          occurredAt: now,
          actorType: "platform-admin",
          action: "platform.admin_action",
          outcome: authorized ? "SUCCESS" : "DENIED",
          actorId,
          resourceType: "platform_demo_datasets",
          resourceId: "platform-demo-data-inventory",
          correlationId: requestId ?? randomUUID(),
          ...(requestId ? { requestId } : {}),
          operation: "platform.demo_data.inventory.read",
          targetType: "platform",
          targetId: "platform-demo-data-inventory"
        };
        const canonical = JSON.stringify({ ...payload, occurredAt: now.toISOString() });
        const integrityHash = createHash("sha256").update(canonical, "utf8").digest("hex");
        await this.mongo.db.collection<{ [key: string]: unknown; _id: string }>("platform_audit_events").insertOne({
          ...payload,
          integrityHash
        }, { session });
        return { authorized, items };
      });
    } catch (cause) {
      if (cause instanceof ForbiddenException || cause instanceof ServiceUnavailableException) throw cause;
      throw new ServiceUnavailableException("Platform demo-data inventory or audit evidence is unavailable.");
    }

    if (!result.authorized) {
      throw new ForbiddenException("Platform demo-data inventory access is not authorized.");
    }
    return result.items;
  }
}
