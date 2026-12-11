export type TenantDemoFixtureRecord = {
  fixtureId: string;
  entityType: "institution" | "student" | "course" | "enrolment";
  demoOnly: true;
  displayName: string;
  attributes: Record<string, string | number | boolean>;
};
export type TenantDemoFixture = {
  datasetId: string;
  name: string;
  description: string;
  environment: "TEST" | "SANDBOX";
  records: TenantDemoFixtureRecord[];
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export function isTenantDemoFixture(value: unknown, expectedDatasetId?: string): value is TenantDemoFixture {
  if (!isRecord(value) || typeof value.datasetId !== "string" ||
      (expectedDatasetId !== undefined && value.datasetId !== expectedDatasetId) ||
      typeof value.name !== "string" || !value.name.trim() ||
      typeof value.description !== "string" ||
      (value.environment !== "TEST" && value.environment !== "SANDBOX") ||
      !Array.isArray(value.records) || value.records.length === 0) return false;
  return value.records.every(record => {
    if (!isRecord(record) || typeof record.fixtureId !== "string" || !record.fixtureId.trim() ||
        !["institution", "student", "course", "enrolment"].includes(String(record.entityType)) ||
        record.demoOnly !== true || typeof record.displayName !== "string" || !record.displayName.trim() ||
        !isRecord(record.attributes)) return false;
    return Object.values(record.attributes).every(item =>
      typeof item === "string" || typeof item === "number" && Number.isFinite(item) || typeof item === "boolean");
  });
}
