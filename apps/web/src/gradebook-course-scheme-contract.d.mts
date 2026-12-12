export interface CourseGradingBand { grade: string; minimumPercentage: number; gradePoint: number }
export interface CourseGradingSchemePayload { name: string; bands: CourseGradingBand[] }
export interface CourseGradingScheme {
  _id: string;
  courseOfferingId: string;
  version: number;
  name: string;
  bands: CourseGradingBand[];
  status: "draft" | "active" | "retired";
  createdAt: string;
  updatedAt: string;
  activatedAt?: string;
  retiredAt?: string;
  retirementReason?: string;
}
export function buildCourseGradingSchemePayload(name: unknown, rows: unknown): CourseGradingSchemePayload;
export function isCourseGradingScheme(value: unknown, expectedOffering: string): value is CourseGradingScheme;
export function isCourseGradingSchemeList(value: unknown, expectedOffering: string): value is { items: CourseGradingScheme[]; limit: 100 };
