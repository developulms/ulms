import { BadRequestException, ConflictException, ForbiddenException, Injectable, ServiceUnavailableException } from "@nestjs/common";
import { createHash, randomUUID } from "node:crypto";
import { MongoService } from "../database/mongo.service";
import { createHostingProviderManifest } from "../integrations/hosting-orchestration-policy";
import { UlmsAuthenticatedPrincipal } from "../tenancy/tenant.types";
import { PlatformMacAccessService } from "./platform-mac-access.service";
import { PlatformAuditReadRepository } from "./platform-audit-read.repository";
import { PlatformHostingProviderRepository, HostingProviderRecord } from "./platform-hosting-provider.repository";

const MAX_PAGE_SIZE = 100;
const MAX_OFFSET = 10_000;

function pageNumber(value: unknown, fallback: number, maximum: number): number {
  if (value === undefined) return fallback;
  if (typeof value !== "string" || !/^(0|[1-9]\d{0,5})$/.test(value)) {
    throw new BadRequestException("Invalid hosting provider pagination.");
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed > maximum) {
    throw new BadRequestException("Hosting provider pagination exceeds the allowed range.");
  }
  return parsed;
}

function actorId(principal: UlmsAuthenticatedPrincipal | undefined): string {
  const value = principal?.subjectId;
  if (typeof value !== "string" || !value.trim() || value.length > 256) {
    throw new ForbiddenException("A verified platform administrator identity is required.");
  }
  return value;
}

@Injectable()
export class PlatformHostingProviderService {
  constructor(
    private readonly mongo: MongoService,
    private readonly access: PlatformMacAccessService,
    private readonly repository: PlatformHostingProviderRepository,
    private readonly audit: PlatformAuditReadRepository
  ) {}

  async register(input: {
    principal: UlmsAuthenticatedPrincipal | undefined;
    requestId?: string;
    manifest: unknown;
  }): Promise<{ registered: true; providerId: string; version: string }> {
    const actor = actorId(input.principal);
    await this.access.authorizeHosting({ principal: input.principal, requestId: input.requestId });

    let manifest: ReturnType<typeof createHostingProviderManifest>;
    try {
      manifest = createHostingProviderManifest(input.manifest);
    } catch {
      throw new BadRequestException("Hosting provider manifest is invalid or contains unsupported fields.");
    }

    const now = new Date();
    const record: HostingProviderRecord = {
      _id: manifest.providerId,
      ...manifest,
      registeredBy: actor,
      registeredAt: now
    };
    const eventId = randomUUID();
    const requestId = typeof input.requestId === "string" &&
      input.requestId.length > 0 && input.requestId.length <= 128 &&
      input.requestId === input.requestId.trim() ? input.requestId : undefined;
    const audit = {
      _id: randomUUID(),
      schemaVersion: 1,
      eventId,
      occurredAt: now,
      actorType: "platform-admin",
      action: "platform.admin_action",
      outcome: "SUCCESS",
      actorId: actor,
      resourceType: "hosting_provider",
      resourceId: manifest.providerId,
      correlationId: requestId ?? eventId,
      ...(requestId ? { requestId } : {}),
      operation: "platform.hosting.provider.register",
      targetType: "platform",
      targetId: manifest.providerId
    };
    const canonical = JSON.stringify({ ...audit, occurredAt: now.toISOString() });
    const integrityHash = createHash("sha256").update(canonical, "utf8").digest("hex");

    try {
      await this.mongo.withTransaction(async (session) => {
        await this.repository.insert(record, session);
        await this.audit.appendAudit({ ...audit, integrityHash }, session);
      });
    } catch (error) {
      if (error && typeof error === "object" && "code" in error && error.code === 11000) {
        throw new ConflictException("A hosting provider with this identifier is already registered.");
      }
      throw new ServiceUnavailableException("Hosting provider registration or audit evidence is unavailable.");
    }

    return { registered: true, providerId: manifest.providerId, version: manifest.version };
  }

  async list(input: {
    principal: UlmsAuthenticatedPrincipal | undefined;
    requestId?: string;
    limit?: unknown;
    offset?: unknown;
  }): Promise<{ items: HostingProviderRecord[]; limit: number; offset: number }> {
    actorId(input.principal);
    await this.access.authorizeHosting({ principal: input.principal, requestId: input.requestId });
    const limit = pageNumber(input.limit, 50, MAX_PAGE_SIZE);
    const offset = pageNumber(input.offset, 0, MAX_OFFSET);
    if (limit < 1) throw new BadRequestException("Hosting provider page size must be at least one.");

    try {
      const items = await this.mongo.withTransaction(session => this.repository.list(offset, limit, session));
      return { items, limit, offset };
    } catch {
      throw new ServiceUnavailableException("Hosting provider inventory is unavailable.");
    }
  }
}
