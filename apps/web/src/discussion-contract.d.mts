export type DiscussionRole = "student" | "instructor" | "moderator";
export type DiscussionThread = Readonly<{ schemaVersion: 1; threadId: string; courseId: string; authorUserId: string; role: DiscussionRole; kind: "discussion" | "announcement"; visibility: "course_members" | "staff_only"; title: string; createdAt: string; postingClosesAt?: string; status: "open" | "locked" | "closed"; pinned: boolean }>;
export type DiscussionPost = Readonly<{ schemaVersion: 1; postId: string; threadId: string; authorUserId: string; parentPostId?: string; body: string; createdAt: string; status: "visible" | "hidden" | "removed" }>;
export type DiscussionModerationAction = Readonly<{ schemaVersion: 1; actionId: string; targetId: string; actorUserId: string; actorRole: "instructor" | "moderator"; action: "hide" | "restore" | "lock" | "unlock" | "remove"; currentState: "visible" | "hidden" | "open" | "locked" | "removed"; reason: string; actedAt: string; auditReference: string }>;
export function isDiscussionThread(value: unknown): value is DiscussionThread;
export function isDiscussionPost(value: unknown): value is DiscussionPost;
export function isDiscussionModerationAction(value: unknown): value is DiscussionModerationAction;
export function isDiscussionThreadList(value: unknown): value is { items: DiscussionThread[] };
export function isDiscussionPostList(value: unknown): value is { items: DiscussionPost[] };
