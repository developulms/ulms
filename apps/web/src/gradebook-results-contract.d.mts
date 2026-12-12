export interface CourseResultItem { enrollmentId: string; weightedPercentage: number }
export interface CourseResults {
  courseOfferingId: string;
  assessmentCount: number;
  assessmentIds: string[];
  gradingScheme: null;
  items: CourseResultItem[];
  limit: 200;
}
export function isCourseResults(value: unknown, expectedOffering: string): value is CourseResults;
