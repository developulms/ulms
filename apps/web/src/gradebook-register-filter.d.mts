import type { Assessment } from "./gradebook-contract.mjs";
export type AssessmentStatusFilter = "all" | Assessment["status"];
export function filterGradebookAssessments<T extends Assessment>(assessments: readonly T[], query?: string, status?: AssessmentStatusFilter | string): T[];
