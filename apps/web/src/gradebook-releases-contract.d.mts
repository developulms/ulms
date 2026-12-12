export interface CourseResultRelease {
  releaseEventId: string;
  snapshotId: string;
  courseOfferingId: string;
  status: "released" | "superseded" | "revoked";
  releasedBy: string;
  releasedAt: string;
  reason: string;
  studentCount: number;
  revokedAt?: string;
  revokedBy?: string;
  revocationReason?: string;
}
export interface CourseResultReleaseList { items: CourseResultRelease[]; limit: 100 }
export function isCourseResultReleaseList(value: unknown, expectedOffering: string): value is CourseResultReleaseList;
