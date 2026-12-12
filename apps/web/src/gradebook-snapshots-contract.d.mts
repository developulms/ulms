import type { CourseResultItem, CourseResultScheme } from "./gradebook-results-contract.mjs";

export interface CourseResultSnapshot {
  snapshotId: string;
  courseOfferingId: string;
  assessmentIds: string[];
  assessmentCount: number;
  gradingScheme: CourseResultScheme | null;
  items: CourseResultItem[];
  createdBy: string;
  createdAt: string;
  sourceHash: string;
}
export interface CourseResultSnapshotList {
  items: CourseResultSnapshot[];
  limit: 50;
  hasMore: boolean;
  nextCursor: string | null;
}
export function isCourseResultSnapshot(value: unknown, expectedOffering: string): value is CourseResultSnapshot;
export function isCourseResultSnapshotList(value: unknown, expectedOffering: string): value is CourseResultSnapshotList;
