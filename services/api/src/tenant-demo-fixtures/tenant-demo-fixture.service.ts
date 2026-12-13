import { Injectable, ServiceUnavailableException } from "@nestjs/common";
import { MongoService } from "../database/mongo.service";
import { OutboxWriter } from "../events/outbox-writer";
import { AuthorizationService } from "../authorization/authorization.service";
import { TenantContextService } from "../tenancy/tenant-context.service";

export type DemoFixtureEnvironment = "TEST" | "SANDBOX";
export type DemoFixtureRecord = {
  fixtureId: string;
  entityType: "institution" | "student" | "course" | "enrolment";
  demoOnly: true;
  displayName: string;
  attributes: Record<string, string | number | boolean>;
};
export type ConsumedDemoFixtureDataset = {
  datasetId: string;
  name: string;
  description: string;
  environment: DemoFixtureEnvironment;
  records: DemoFixtureRecord[];
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const UNSAFE_ATTRIBUTE = /(password|secret|token|phone|mobile|telephone|ssn|passport|medical|address|birth|\\bdob\\b|national.?id|government.?id|bank|credit.?card|card.?number|iban|routing.?number|account.?number|payroll|compensation|income|wage|health|diagnos|tax)/i;

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function safeAttributes(value: unknown): value is Record<string, string | number | boolean> {
  if (!isPlainRecord(value) || Object.keys(value).length > 40) return false;
  return Object.entries(value).every(([key, item]) =>
    key.length > 0 && key.length <= 80 && !UNSAFE_ATTRIBUTE.test(key) &&
    (!/^email$/i.test(key) || (typeof item === "string" && /@example\\.(invalid|test)$/.test(item))) &&
    (typeof item === "string" ? item.length <= 256 :
      typeof item === "number" ? Number.isFinite(item) : typeof item === "boolean"));
}

function validateDataset(value: unknown, expectedId: string): ConsumedDemoFixtureDataset | null {
  if (!isPlainRecord(value) || value.datasetId !== expectedId ||
      typeof value.name !== "string" || !value.name.trim() || value.name.length > 120 ||
      typeof value.description !== "string" || value.description.length > 500 ||
      (value.environment !== "TEST" && value.environment !== "SANDBOX") ||
      !Array.isArray(value.records) || value.records.length < 1 || value.records.length > 500) return null;
  const records = value.records;
  if (!records.every((record) => isPlainRecord(record) &&
      typeof record.fixtureId === "string" && /^demo-[a-z0-9-]{2,59}$/.test(record.fixtureId) &&
      ["institution", "student", "course", "enrolment"].includes(String(record.entityType)) &&
      record.demoOnly === true && typeof record.displayName === "string" &&
      !!record.displayName.trim() && record.displayName.length <= 160 &&
      safeAttributes(record.attributes)) ||
      new Set(records.map((record) => (record as Record<string, unknown>).fixtureId)).size !== records.length ||
      JSON.stringify(records).length > 1024 * 1024) return null;
  return {
    datasetId: expectedId,
    name: value.name,
    description: value.description,
    environment: value.environment,
    records: records as DemoFixtureRecord[]
  };
}

@Injectable()
export class TenantDemoFixtureService {
  constructor(
    private readonly mongo: MongoService,
    private readonly tenantContext: TenantContextService,
    private readonly authorization: AuthorizationService,
    private readonly outbox: OutboxWriter
  ) {}

  async consume(datasetId: string, requestId?: string): Promise<ConsumedDemoFixtureDataset | null> {
    const context = this.tenantContext.require();
    const validId = typeof datasetId === "string" && UUID.test(datasetId);
    const safeRequestId = typeof requestId === "string" && requestId.length > 0 &&
      requestId.length <= 128 && requestId === requestId.trim() ? requestId : undefined;

    try {
      return await this.mongo.withTransaction(async (session) => {
        let dataset: ConsumedDemoFixtureDataset | null = null;
        if (process.env.NODE_ENV !== "production" && validId) {
          const stored = await this.mongo.db.collection("platform_demo_datasets").findOne({
            datasetId,
            enabled: true,
            hidden: false,
            environment: { $in: ["TEST", "SANDBOX"] }
          }, {
            session,
            projection: { _id: 0, datasetId: 1, name: 1, description: 1, environment: 1, records: 1 }
          });
          const candidate = validateDataset(stored, datasetId);
          if (candidate) {
            try {
              this.authorization.assertCurrentAllowed({
                tenantId: context.tenantId,
                type: "demo_dataset",
                id: candidate.datasetId,
                attributes: { environment: candidate.environment, enabled: true, hidden: false, demoOnly: true }
              }, "demo_data.consume", { requiredPermissions: ["demo_data.consume"] });
              dataset = candidate;
            } catch {
              dataset = null;
            }
          }
        }

        const outcome = dataset ? "SUCCESS" : "DENIED";
        await this.outbox.append({
          eventType: dataset ? "security.demo_data.consumed" : "security.demo_data.consumption_denied",
          schemaVersion: 1,
          aggregateType: "demo_dataset",
          aggregateId: validId ? datasetId : "invalid-dataset",
          payload: {
            actorSubjectId: context.subjectId,
            outcome,
            ...(safeRequestId ? { requestId: safeRequestId } : {}),
            ...(dataset ? { environment: dataset.environment } : {})
          }
        }, session);
        return dataset;
      });
    } catch {
      throw new ServiceUnavailableException("Tenant demo-fixture availability or audit evidence could not be verified.");
    }
  }
}
