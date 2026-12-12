export interface GradebookGradingSchemeBand {
  minimumBasisPoints: number;
  maximumBasisPoints: number;
  grade: string;
  gradePoint: number;
}
export interface GradebookGradingSchemePayload {
  code: string;
  name: string;
  bands: GradebookGradingSchemeBand[];
}
export interface GradebookGradingSchemeView {
  _id: string;
  code: string;
  name: string;
  version: number;
  status: "draft" | "active" | "retired";
  bands: GradebookGradingSchemeBand[];
  updatedAt: string;
  effectiveFrom?: string;
  retirementReason?: string;
}
export function buildGradebookGradingSchemePayload(
  code: unknown,
  name: unknown,
  rows: unknown
): GradebookGradingSchemePayload;
export function isGradingSchemeList(
  value: unknown
): value is { items: GradebookGradingSchemeView[]; limit: 100 };
