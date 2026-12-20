type DiscussionRole = "student" | "instructor" | "moderator";
type ThreadInput = {
  threadId: string; courseId: string; authorUserId: string; role: DiscussionRole;
  kind: "discussion" | "announcement"; visibility: "course_members" | "staff_only";
  title: string; createdAt: string; postingClosesAt?: string;
};
type PostInput = {
  postId: string; threadId: string; authorUserId: string; parentPostId?: string;
  body: string; createdAt: string;
};
type ModerationInput = {
  actionId: string; targetId: string; actorUserId: string; actorRole: DiscussionRole;
  action: "hide" | "restore" | "lock" | "unlock" | "remove";
  currentState: "visible" | "hidden" | "open" | "locked" | "removed";
  reason: string; actedAt: string; auditReference: string;
};
const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,119}$/;
const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/;
function plain(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}
function instant(value: unknown): value is string {
  if (typeof value !== "string" || !INSTANT.test(value)) return false;
  const time = Date.parse(value);
  return Number.isFinite(time) && new Date(time).toISOString().replace(".000Z", "Z") === value;
}
function id(value: unknown): value is string {
  return typeof value === "string" && ID.test(value);
}
function text(value: unknown, max: number): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.length <= max &&
    !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value);
}
export type DiscussionThread = Readonly<ThreadInput & { schemaVersion: 1; status: "open"; pinned: false }>;
export function createDiscussionThread(input: ThreadInput): DiscussionThread {
  if (!plain(input)) throw new TypeError("Discussion thread must be a plain object.");
  const allowed = new Set(["threadId", "courseId", "authorUserId", "role", "kind", "visibility", "title", "createdAt", "postingClosesAt"]);
  if (Object.keys(input).some(key => !allowed.has(key))) throw new TypeError("Discussion thread contains unsupported fields.");
  for (const field of ["threadId", "courseId", "authorUserId"] as const) {
    if (!id(input[field])) throw new TypeError(field + " must be a valid identifier.");
  }
  if (!["student", "instructor", "moderator"].includes(input.role)) throw new TypeError("Discussion role is invalid.");
  if (!["discussion", "announcement"].includes(input.kind)) throw new TypeError("Thread kind is invalid.");
  if (input.kind === "announcement" && input.role === "student") throw new TypeError("Only course staff may create announcements.");
  if (!["course_members", "staff_only"].includes(input.visibility)) throw new TypeError("Thread visibility is invalid.");
  if (input.visibility === "staff_only" && input.role === "student") throw new TypeError("Students cannot create staff-only threads.");
  if (!text(input.title, 180) || /[<>]/.test(input.title)) throw new TypeError("Thread title must be plain text up to 180 characters.");
  if (!instant(input.createdAt)) throw new TypeError("Thread timestamp must be a valid UTC instant.");
  if (input.postingClosesAt !== undefined &&
      (!instant(input.postingClosesAt) || Date.parse(input.postingClosesAt) <= Date.parse(input.createdAt))) {
    throw new TypeError("Posting close time must be later than thread creation.");
  }
  return Object.freeze({ schemaVersion: 1, ...input, title: input.title.trim(), status: "open", pinned: false });
}
export type DiscussionPost = Readonly<PostInput & { schemaVersion: 1; status: "visible" }>;
export function createDiscussionPost(input: PostInput): DiscussionPost {
  if (!plain(input)) throw new TypeError("Discussion post must be a plain object.");
  const allowed = new Set(["postId", "threadId", "authorUserId", "parentPostId", "body", "createdAt"]);
  if (Object.keys(input).some(key => !allowed.has(key))) throw new TypeError("Discussion post contains unsupported fields.");
  for (const field of ["postId", "threadId", "authorUserId"] as const) {
    if (!id(input[field])) throw new TypeError(field + " must be a valid identifier.");
  }
  if (input.parentPostId !== undefined && (!id(input.parentPostId) || input.parentPostId === input.postId)) {
    throw new TypeError("Reply parent must be a different valid post identifier.");
  }
  if (!text(input.body, 10000) || /<\s*\/?\s*(script|iframe|object|embed)\b/i.test(input.body)) {
    throw new TypeError("Discussion body must be bounded plain text.");
  }
  if (!instant(input.createdAt)) throw new TypeError("Post timestamp must be a valid UTC instant.");
  return Object.freeze({ schemaVersion: 1, ...input, body: input.body.trim(), status: "visible" });
}
export type DiscussionModerationAction = Readonly<ModerationInput & { schemaVersion: 1 }>;
export function createDiscussionModerationAction(input: ModerationInput): DiscussionModerationAction {
  if (!plain(input)) throw new TypeError("Moderation action must be a plain object.");
  const allowed = new Set(["actionId", "targetId", "actorUserId", "actorRole", "action", "currentState", "reason", "actedAt", "auditReference"]);
  if (Object.keys(input).some(key => !allowed.has(key))) throw new TypeError("Moderation action contains unsupported fields.");
  for (const field of ["actionId", "targetId", "actorUserId", "auditReference"] as const) {
    if (!id(input[field])) throw new TypeError(field + " must be a valid identifier.");
  }
  if (!["instructor", "moderator"].includes(input.actorRole)) throw new TypeError("Only course staff can moderate discussions.");
  if (input.action === "hide" && input.currentState !== "visible") throw new TypeError("Only visible content can be hidden.");
  if (input.action === "restore" && input.currentState !== "hidden") throw new TypeError("Only hidden content can be restored.");
  if (input.action === "lock" && input.currentState !== "open") throw new TypeError("Only open threads can be locked.");
  if (input.action === "unlock" && input.currentState !== "locked") throw new TypeError("Only locked threads can be unlocked.");
  if (input.action === "remove" && !["visible", "hidden"].includes(input.currentState)) throw new TypeError("Only retained content can be removed.");
  if (!["hide", "restore", "lock", "unlock", "remove"].includes(input.action)) throw new TypeError("Moderation action is invalid.");
  if (!text(input.reason, 500)) throw new TypeError("Moderation requires a bounded reason.");
  if (!instant(input.actedAt)) throw new TypeError("Moderation timestamp must be a valid UTC instant.");
  return Object.freeze({ schemaVersion: 1, ...input, reason: input.reason.trim() });
}
