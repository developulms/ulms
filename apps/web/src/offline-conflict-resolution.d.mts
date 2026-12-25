export function normalizeCourseProgressSnapshot(value: unknown): CourseProgressSnapshot;
export type CourseProgressSnapshot = Readonly<{ courseId: string; activityId: string; version: string; progressPercent: number; completedAt: string | null; mutationId?: string }>;
export type CourseProgressConflictDecision =
  | Readonly<{ decision: "converged"; reason: "identical-progress-state" }>
  | Readonly<{ decision: "server-wins"; reason: "server-progress-is-ahead" | "server-completion-authoritative" }>
  | Readonly<{ decision: "retry-local"; reason: "monotonic-progress-advance" | "preserve-local-completion"; payload: Omit<CourseProgressSnapshot, "mutationId"> }>
  | Readonly<{ decision: "manual-review"; reason: "resource-identity-mismatch" | "course-version-changed" | "completion-time-disagreement" }>;
export class OfflineConflictError extends Error { constructor(message: string); }
export function resolveCourseProgressConflict(local: CourseProgressSnapshot, server: CourseProgressSnapshot): CourseProgressConflictDecision;
export const offlineConflictPolicy: Readonly<{ domain: "course-progress"; strategy: "monotonic-progress-with-version-fencing"; neverDecrementProgress: true; changedCourseVersionRequiresManualReview: true; ambiguousCompletionRequiresManualReview: true; automaticLastWriteWins: false }>;
