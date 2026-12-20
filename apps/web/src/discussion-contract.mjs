export type DiscussionRole = "student" | "instructor" | "moderator";
export type DiscussionThread = Readonly<{
  schemaVersion: 1; threadId: string; courseId: string; authorUserId: string;
  role: DiscussionRole; kind: "discussion" | "announcement";
  visibility: "course_members" | "staff_only"; title: string; createdAt: string;
  postingClosesAt?: string; status: "open" | "locked" | "closed"; pinned: boolean;
}>;
export type DiscussionPost = Readonly<{
  schemaVersion: 1; postId: string; threadId: string; authorUserId: string;
  parentPostId?: string; body: string; createdAt: string;
  status: "visible" | "hidden" | "removed";
}>;
export type DiscussionModerationAction = Readonly<{
  schemaVersion: 1; actionId: string; targetId: string; actorUserId: string;
  actorRole: "instructor" | "moderator"; action: "hide" | "restore" | "lock" | "unlock" | "remove";
  currentState: "visible" | "hidden" | "open" | "locked" | "removed";
  reason: string; actedAt: string; auditReference: string;
}>;
const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,119}$/;
const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/;
const roles = new Set(["student", "instructor", "moderator"]);
const hasOnlyKeys = (value: Record<string, unknown>, allowed: readonly string[]) =>
  Object.keys(value).every(key => allowed.includes(key));
const record = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value) &&
  (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
const validId = (value: unknown): value is string => typeof value === "string" && ID.test(value);
const validInstant = (value: unknown): value is string => {
  if (typeof value !== "string" || !INSTANT.test(value)) return false;
  const time = Date.parse(value);
  return Number.isFinite(time) && new Date(time).toISOString().replace(".000Z", "Z") === value;
};
const boundedText = (value: unknown, max: number): value is string =>
  typeof value === "string" && value.trim().length > 0 && value.length <= max &&
  !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value);

export function isDiscussionThread(value: unknown): value is DiscussionThread {
  if (!record(value) || !hasOnlyKeys(value, ["schemaVersion","threadId","courseId","authorUserId","role","kind","visibility","title","createdAt","postingClosesAt","status","pinned"])) return false;
  if (value.schemaVersion !== 1 || !validId(value.threadId) || !validId(value.courseId) || !validId(value.authorUserId)) return false;
  if (!roles.has(String(value.role)) || !["discussion","announcement"].includes(String(value.kind)) ||
      !["course_members","staff_only"].includes(String(value.visibility)) ||
      !boundedText(value.title,180) || /[<>]/.test(String(value.title)) ||
      !validInstant(value.createdAt) || !["open","locked","closed"].includes(String(value.status)) ||
      typeof value.pinned !== "boolean") return false;
  if (value.kind === "announcement" && value.role === "student") return false;
  if (value.visibility === "staff_only" && value.role === "student") return false;
  if (value.postingClosesAt !== undefined &&
      (!validInstant(value.postingClosesAt) || Date.parse(value.postingClosesAt) <= Date.parse(String(value.createdAt)))) return false;
  return true;
}

export function isDiscussionPost(value: unknown): value is DiscussionPost {
  if (!record(value) || !hasOnlyKeys(value, ["schemaVersion","postId","threadId","authorUserId","parentPostId","body","createdAt","status"])) return false;
  return value.schemaVersion === 1 && validId(value.postId) && validId(value.threadId) &&
    validId(value.authorUserId) && (value.parentPostId === undefined || (validId(value.parentPostId) && value.parentPostId !== value.postId)) &&
    boundedText(value.body,10000) && !/<\s*\/?\s*(script|iframe|object|embed)\b/i.test(String(value.body)) &&
    validInstant(value.createdAt) && ["visible","hidden","removed"].includes(String(value.status));
}

export function isDiscussionModerationAction(value: unknown): value is DiscussionModerationAction {
  if (!record(value) || !hasOnlyKeys(value, ["schemaVersion","actionId","targetId","actorUserId","actorRole","action","currentState","reason","actedAt","auditReference"])) return false;
  if (value.schemaVersion !== 1 || !validId(value.actionId) || !validId(value.targetId) ||
      !validId(value.actorUserId) || !validId(value.auditReference) ||
      !["instructor","moderator"].includes(String(value.actorRole)) ||
      !["hide","restore","lock","unlock","remove"].includes(String(value.action)) ||
      !boundedText(value.reason,500) || !validInstant(value.actedAt)) return false;
  const allowed: Record<string,string[]> = {
    hide:["visible"], restore:["hidden"], lock:["open"], unlock:["locked"], remove:["visible","hidden"]
  };
  return allowed[String(value.action)]?.includes(String(value.currentState)) ?? false;
}

export function isDiscussionThreadList(value: unknown): value is { items: DiscussionThread[] } {
  return record(value) && hasOnlyKeys(value,["items"]) && Array.isArray(value.items) &&
    value.items.every(isDiscussionThread);
}
export function isDiscussionPostList(value: unknown): value is { items: DiscussionPost[] } {
  return record(value) && hasOnlyKeys(value,["items"]) && Array.isArray(value.items) &&
    value.items.every(isDiscussionPost);
}
