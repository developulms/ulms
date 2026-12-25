export type OfflineMutationType = "course.progress.record";
export type OfflineSyncScope = Readonly<{ tenantId: string; subjectId: string; scopeKey: string }>;
export type CourseProgressMutation = Readonly<{
  courseId: string; activityId: string; progressPercent: number; completedAt?: string | null; version?: string;
}>;
export type OfflineSyncSummary = Readonly<{ accepted: number; retried: number; blocked: number; remaining: number }>;
export class OfflineSyncError extends Error { constructor(message: string); }
export function createOfflineSyncScope(tenantId: string, subjectId: string): OfflineSyncScope;
export function createOfflineMutation(scope: OfflineSyncScope, type: OfflineMutationType, payload: CourseProgressMutation, now?: number, id?: string): Readonly<Record<string, unknown>>;
export function openOfflineSyncDatabase(factory?: IDBFactory): Promise<IDBDatabase>;
export function enqueueOfflineMutation(scope: OfflineSyncScope, type: OfflineMutationType, payload: CourseProgressMutation): Promise<{ id: string; state: "queued"; queuedAt: number }>;
export function listOfflineMutations(scope: OfflineSyncScope): Promise<ReadonlyArray<{ id: string; type: OfflineMutationType; state: string; attempts: number; createdAt: number; nextAttemptAt: number; lastErrorCode: string | null; conflictDecision: string | null; conflictReason: string | null }>>;
export type OfflineConflictReview = Readonly<{ id: string; type: OfflineMutationType; reason: string; localSnapshot: CourseProgressMutation; serverSnapshot: import("./offline-conflict-resolution.mjs").CourseProgressSnapshot; createdAt: number }>;
export function listOfflineConflictReviews(scope: OfflineSyncScope): Promise<ReadonlyArray<OfflineConflictReview>>;
export function resolveOfflineConflictReview(scope: OfflineSyncScope, mutationId: string, action: "accept-server" | "retry-local"): Promise<Readonly<{ resolved: true; action: "accept-server" | "retry-local" }>>;
export function clearOfflineSyncScope(scope: OfflineSyncScope): Promise<void>;
export function drainOfflineQueue(scope: OfflineSyncScope, sender: (request: { idempotencyKey: string; type: OfflineMutationType; payload: CourseProgressMutation; tenantId: string }) => Promise<{ status: "accepted" | "duplicate" | "conflict" | "rejected" | "retry" }>, options?: { maximum?: number }): Promise<OfflineSyncSummary>;
export const offlineSyncPolicy: Readonly<{ databaseName: string; approvedMutations: OfflineMutationType[]; maxPendingPerScope: number; maxPayloadBytes: number; maxAttempts: number; maxMutationAgeMs: number; idempotencyRequired: boolean; tenantAndSubjectScoped: boolean }>;
