export interface CourseResultBand { grade: string; minimumPercentage: number; gradePoint: number }
export interface CourseResultScheme {
  gradingSchemeId: string;
  version: number;
  name: string;
  bands: CourseResultBand[];
}
export interface CourseResultItem {
  enrollmentId: string;
  weightedPercentage: number;
  grade?: string;
  gradePoint?: number;
}
export interface CourseResults {
  courseOfferingId: string;
  assessmentCount: number;
  assessmentIds: string[];
  gradingScheme: CourseResultScheme | null;
  items: CourseResultItem[];
  limit: 200;
}
export function isCourseResults(value: unknown, expectedOffering: string): value is CourseResults;
