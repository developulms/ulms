import { types as utilTypes } from "node:util";

const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const SHA256 = /^[a-f0-9]{64}$/;
const MIME = /^(application\/pdf|application\/vnd\.openxmlformats-officedocument\.[a-z0-9.+-]+|application\/vnd\.oasis\.opendocument\.[a-z0-9.+-]+|text\/(plain|markdown|html)|image\/(png|jpeg|webp)|audio\/(mpeg|mp4|ogg)|video\/(mp4|webm))$/;
export type LearningContentType = "document" | "video" | "link" | "file";
export type LearningContentStatus = "draft" | "published" | "archived";
export type LearningContentAudience = "enrolled_learners" | "course_staff";
export interface LearningContentVersionInput {
  readonly contentId: string;
  readonly courseOfferingId: string;
  readonly version: number;
  readonly contentType: LearningContentType;
  readonly title: string;
  readonly description?: string;
  readonly sourceRef: string;
  readonly mimeType?: string;
  readonly byteLength?: number;
  readonly checksumSha256?: string;
  readonly externalUrl?: string;
  readonly audience: LearningContentAudience;
  readonly createdBy: string;
  readonly createdAt: string;
}
export interface LearningContentVersion extends LearningContentVersionInput {
  readonly schemaVersion: 1;
  readonly status: LearningContentStatus;
  readonly publishedBy?: string;
  readonly publishedAt?: string;
  readonly archivedBy?: string;
  readonly archivedAt?: string;
  readonly archiveReason?: string;
}
export type LearningContentDecision =
  | { readonly allowed: true; readonly content: LearningContentVersion }
  | { readonly allowed: false; readonly code: "INVALID_INPUT" | "PERMISSION_REQUIRED" | "INVALID_TRANSITION" | "REASON_REQUIRED" | "VERSION_CONFLICT" };

function plain(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value) || utilTypes.isProxy(value)) return false;
  try {
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) return false;
    const keys = Reflect.ownKeys(value);
    for (const key of keys) {
      if (typeof key !== "string") return false;
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || descriptor.enumerable !== true || !("value" in descriptor)) return false;
    }
    return true;
  } catch { return false; }
}
function safePermissions(value: unknown): readonly string[] | null {
  if (!Array.isArray(value) || utilTypes.isProxy(value) || Object.getPrototypeOf(value) !== Array.prototype || value.length > 100) return null;
  try {
    const keys = Reflect.ownKeys(value);
    if (keys.length !== value.length + 1 || !keys.includes("length")) return null;
    const result: string[] = [];
    const seen = new Set<string>();
    for (let index = 0; index < value.length; index++) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || descriptor.enumerable !== true || !("value" in descriptor) ||
          typeof descriptor.value !== "string" || descriptor.value.trim() !== descriptor.value ||
          descriptor.value.length < 1 || descriptor.value.length > 128 || seen.has(descriptor.value)) return null;
      seen.add(descriptor.value);
      result.push(descriptor.value);
    }
    return Object.freeze(result);
  } catch { return null; }
}
function instant(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) return false;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) && new Date(parsed).toISOString() === value;
}
function text(value: unknown, min: number, max: number): value is string {
  return typeof value === "string" && value.trim().length >= min && value.length <= max &&
    !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value);
}
function hasPermission(permissions: readonly string[], permission: string): boolean {
  return permissions.includes(permission);
}
function validLifecycleMetadata(record: Record<string, unknown>): boolean {
  const has = (key: string) => Object.prototype.hasOwnProperty.call(record, key);
  if (record.status === "draft") {
    return !["publishedBy","publishedAt","archivedBy","archivedAt","archiveReason"].some(has);
  }
  if (record.status === "published") {
    return typeof record.publishedBy === "string" && ID.test(record.publishedBy) &&
      instant(record.publishedAt) && Date.parse(record.publishedAt) >= Date.parse(record.createdAt as string) &&
      !["archivedBy","archivedAt","archiveReason"].some(has);
  }
  if (record.status === "archived") {
    return typeof record.publishedBy === "string" && ID.test(record.publishedBy) && instant(record.publishedAt) &&
      typeof record.archivedBy === "string" && ID.test(record.archivedBy) && instant(record.archivedAt) &&
      Date.parse(record.publishedAt) >= Date.parse(record.createdAt as string) &&
      Date.parse(record.archivedAt) >= Date.parse(record.publishedAt) &&
      text(record.archiveReason, 10, 500);
  }
  return false;
}
function validExternalUrl(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 2048) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.hash &&
      url.hostname.length > 0 && !url.hostname.endsWith(".local") && url.hostname !== "localhost";
  } catch { return false; }
}

/** Creates an immutable draft metadata version; callers must persist it tenant-scoped and audit the write. */
export function createLearningContentVersion(input: LearningContentVersionInput): LearningContentVersion {
  if (!plain(input)) throw new TypeError("Learning content version must be a plain object.");
  const allowed = new Set(["contentId", "courseOfferingId", "version", "contentType", "title", "description", "sourceRef", "mimeType", "byteLength", "checksumSha256", "externalUrl", "audience", "createdBy", "createdAt"]);
  if (Object.keys(input).some(key => !allowed.has(key))) throw new TypeError("Learning content version contains unsupported properties.");
  if (![input.contentId, input.courseOfferingId, input.sourceRef, input.createdBy].every(value => typeof value === "string" && ID.test(value)) ||
      !Number.isSafeInteger(input.version) || input.version < 1 ||
      !["document", "video", "link", "file"].includes(input.contentType) ||
      !text(input.title, 3, 180) ||
      (input.description !== undefined && !text(input.description, 1, 4000)) ||
      !["enrolled_learners", "course_staff"].includes(input.audience) ||
      !instant(input.createdAt)) throw new TypeError("Learning content metadata is invalid.");
  if (input.contentType === "link") {
    if (!validExternalUrl(input.externalUrl) || input.mimeType !== undefined || input.byteLength !== undefined || input.checksumSha256 !== undefined) {
      throw new TypeError("Link content requires a safe HTTPS URL and cannot include uploaded-file metadata.");
    }
  } else {
    if (input.externalUrl !== undefined || typeof input.mimeType !== "string" || !MIME.test(input.mimeType) ||
        !Number.isSafeInteger(input.byteLength) || (input.byteLength as number) < 1 || (input.byteLength as number) > 100_000_000 ||
        typeof input.checksumSha256 !== "string" || !SHA256.test(input.checksumSha256)) {
      throw new TypeError("Uploaded content requires an allowed MIME type, bounded size and SHA-256 checksum.");
    }
    if (input.contentType === "video" && !input.mimeType.startsWith("video/")) throw new TypeError("Video content requires a video MIME type.");
    if (input.contentType === "document" && !/^(application\/pdf|application\/vnd\.|text\/)/.test(input.mimeType)) throw new TypeError("Document content requires a document MIME type.");
  }
  return Object.freeze({ schemaVersion: 1, ...input, title: input.title.trim(), status: "draft" });
}

/** Enforces the metadata lifecycle. Tenant identity and permissions must come from trusted request context. */
export function transitionLearningContent(
  current: LearningContentVersion,
  action: "publish" | "archive",
  actorSubjectId: string,
  actorPermissions: readonly string[],
  now: string,
  reason?: string
): LearningContentDecision {
  const permissions = safePermissions(actorPermissions);
  const allowedCurrentKeys = new Set(["schemaVersion","contentId","courseOfferingId","version","contentType","title","description","sourceRef","mimeType","byteLength","checksumSha256","externalUrl","audience","createdBy","createdAt","status","publishedBy","publishedAt","archivedBy","archivedAt","archiveReason"]);
  if (!plain(current) || Object.keys(current).some(key => !allowedCurrentKeys.has(key)) || !permissions || current.schemaVersion !== 1 || !ID.test(actorSubjectId) || !instant(now) ||
      !ID.test(current.contentId) || !ID.test(current.courseOfferingId) || !ID.test(current.sourceRef) ||
      !Number.isSafeInteger(current.version) || current.version < 1 || !instant(current.createdAt) ||
      !["draft", "published", "archived"].includes(current.status) || !validLifecycleMetadata(current)) {
    return { allowed: false, code: "INVALID_INPUT" };
  }
  if (action === "publish") {
    if (current.status !== "draft") return { allowed: false, code: "INVALID_TRANSITION" };
    if (!hasPermission(permissions, "learning.content.publish")) return { allowed: false, code: "PERMISSION_REQUIRED" };
    if (Date.parse(now) < Date.parse(current.createdAt)) return { allowed: false, code: "INVALID_INPUT" };
    return { allowed: true, content: Object.freeze({ ...current, status: "published", publishedBy: actorSubjectId, publishedAt: now }) };
  }
  if (action === "archive") {
    if (current.status !== "published") return { allowed: false, code: "INVALID_TRANSITION" };
    if (!hasPermission(permissions, "learning.content.archive")) return { allowed: false, code: "PERMISSION_REQUIRED" };
    if (!text(reason, 10, 500)) return { allowed: false, code: "REASON_REQUIRED" };
    if (Date.parse(now) < Date.parse(current.publishedAt ?? current.createdAt)) return { allowed: false, code: "INVALID_INPUT" };
    return { allowed: true, content: Object.freeze({ ...current, status: "archived", archivedBy: actorSubjectId, archivedAt: now, archiveReason: reason.trim() }) };
  }
  return { allowed: false, code: "INVALID_TRANSITION" };
}
