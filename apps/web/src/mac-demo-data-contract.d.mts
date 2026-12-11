export type DemoDatasetSummary = {
  datasetId: string; name: string; environment?: "TEST" | "SANDBOX";
  enabled: boolean; hidden: boolean; recordCount: number;
};
export type DemoFixtureRecord = {
  fixtureId: string; entityType: "institution" | "student" | "course" | "enrolment";
  demoOnly: true; displayName: string; attributes: Record<string, string | number | boolean>;
};
export type DemoDatasetInput = {
  datasetId: string; name: string; description: string; environment: "TEST" | "SANDBOX";
  records: DemoFixtureRecord[];
};
export function isDemoDatasetInventory(value: unknown): value is DemoDatasetSummary[];
export function isDemoDatasetInput(value: unknown): value is DemoDatasetInput;
export function isApprovalReference(value: unknown): value is { approvalId: string };
