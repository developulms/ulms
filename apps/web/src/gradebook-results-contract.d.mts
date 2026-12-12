export interface CourseResultItem { enrollmentId: string; weightedPercentage: number; grade?: string; gradePoint?: number }
export interface CourseResults {
  courseOfferingId: string;
  assessmentCount: number;
  assessmentIds: string[];
  gradingScheme: { gradingSchemeId: string; version: number; name: string } | null;
  items: CourseResultItem[];
  limit: 200;
}
export function isCourseResults(value: unknown, expectedOffering: string): value is CourseResults;
