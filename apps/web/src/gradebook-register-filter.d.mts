import type { Assessment } from "./gradebook-contract.js";
export type AssessmentStatusFilter = "all" | Assessment["status"];
export function filterGradebookAssessments<T extends Assessment>(assessments: readonly T[], query?: string, status?: AssessmentStatusFilter | string): T[];
