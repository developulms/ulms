import { ForbiddenException, Injectable, ServiceUnavailableException } from "@nestjs/common";
import { createHash, randomUUID } from "node:crypto";
import { MongoService } from "../database/mongo.service";
import { UlmsAuthenticatedPrincipal } from "../tenancy/tenant.types";
import { evaluatePlatformAdminStepUp } from "./platform-admin-step-up";
import { PlatformAuditReadRepository } from "./platform-audit-read.repository";

@Injectable()
export class PlatformDemoDataFixtureTemplateService {
  constructor(
    private readonly mongo: MongoService,
    private readonly audit: PlatformAuditReadRepository
  ) {}

  async getStandard(input: {
    principal: UlmsAuthenticatedPrincipal | undefined;
    requestId?: string;
  }) {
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
    let authorized = false;
    try {
      authorized = await this.mongo.withTransaction(async (session) => {
        const allowed = stepUp.allowed &&
          await this.audit.hasGrant(actorId, "platform.demo_data.manage", now, session);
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
          outcome: allowed ? "SUCCESS" : "DENIED",
          actorId,
          resourceType: "platform_demo_fixture_template",
          resourceId: "standard-synthetic-fixture",
          correlationId: requestId ?? randomUUID(),
          ...(requestId ? { requestId } : {}),
          operation: "platform.demo_data.template.read",
          targetType: "platform",
          targetId: "standard-synthetic-fixture"
        };
        const canonical = JSON.stringify({ ...payload, occurredAt: now.toISOString() });
        const integrityHash = createHash("sha256").update(canonical, "utf8").digest("hex");
        await this.audit.appendAudit({ ...payload, integrityHash }, session);
        return allowed;
      });
    } catch (cause) {
      if (cause instanceof ForbiddenException || cause instanceof ServiceUnavailableException) throw cause;
      throw new ServiceUnavailableException("Standard demo fixture template or audit evidence is unavailable.");
    }
    if (!authorized) throw new ForbiddenException("Standard demo fixture template access is not authorized.");

    // A fresh in-memory template only: this endpoint never writes a dataset or activates demo data.
    return {
      datasetId: randomUUID(),
      name: "ULMS standard synthetic test dataset",
      description: "Synthetic-only sample records for isolated TEST or SANDBOX workflows. No real personal data.",
      environment: "TEST" as const,
      records: [
        {
          fixtureId: "demo-institution-001",
          entityType: "institution" as const,
          demoOnly: true as const,
          displayName: "Example University",
          attributes: { institutionCode: "DEMO-UNI-001", status: "active", campusCount: 2 }
        },
        {
          fixtureId: "demo-student-001",
          entityType: "student" as const,
          demoOnly: true as const,
          displayName: "Alex Example",
          attributes: { studentNumber: "DEMO-STU-001", studyLevel: "undergraduate", status: "active", email: "student@example.invalid" }
        },
        {
          fixtureId: "demo-course-001",
          entityType: "course" as const,
          demoOnly: true as const,
          displayName: "Introduction to Example Studies",
          attributes: { courseCode: "DEMO-101", credits: 15, deliveryMode: "on-campus" }
        },
        {
          fixtureId: "demo-enrolment-001",
          entityType: "enrolment" as const,
          demoOnly: true as const,
          displayName: "Example Student Enrolment",
          attributes: { enrolmentReference: "DEMO-ENR-001", academicYear: "2026/27", status: "active" }
        }
      ]
    };
  }
}
