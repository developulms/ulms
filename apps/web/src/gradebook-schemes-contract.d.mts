export interface GradeBand {
  grade: string;
  minimumPercentage: number;
  gradePoint: number;
}

export interface GradeScheme {
  gradingSchemeId: string;
  courseOfferingId: string;
  version: number;
  name: string;
  bands: GradeBand[];
  status: "draft" | "active" | "retired";
  createdAt: string;
  updatedAt: string;
  activatedAt?: string;
  retiredAt?: string;
}

export interface GradeSchemeList {
  items: GradeScheme[];
  limit: 100;
}

export function isGradeBand(value: unknown): value is GradeBand;
export function isGradingScheme(value: unknown, expectedOffering: string): value is GradeScheme;
export function isGradingSchemeList(value: unknown, expectedOffering: string): value is GradeSchemeList;
export function isGradingSchemeLifecycleResult(value: unknown, offeringId: string, gradingSchemeId: string, status: "active" | "retired"): boolean;
