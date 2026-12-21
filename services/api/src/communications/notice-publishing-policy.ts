export const NOTICE_CATEGORIES = ["academic", "finance", "service", "system"] as const;
export type NoticeCategory = typeof NOTICE_CATEGORIES[number];
export type NoticeStatus = "draft" | "scheduled" | "published" | "withdrawn";

export interface CreateNoticeInput {
  readonly noticeId: string;
  readonly title: string;
  readonly body: string;
  readonly category: NoticeCategory;
  readonly publishAt?: string;
  readonly expiresAt?: string;
  readonly createdAt: string;
}
export type NoticeDraft = Readonly<CreateNoticeInput & {
  readonly schemaVersion: 1;
  readonly status: "draft";
}>;
export type NoticeLifecycleDecision =
  | { readonly allowed: true; readonly action: "schedule" | "publish" | "withdraw" | "unchanged"; readonly status: NoticeStatus }
  | { readonly allowed: false; readonly code: string };

const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/;
const CATEGORIES = new Set<string>(NOTICE_CATEGORIES);
function plain(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
function validInstant(value: unknown): value is string {
  if (typeof value !== "string" || !INSTANT.test(value)) return false;
  const time = Date.parse(value);
  const canonical = new Date(time).toISOString();
  return Number.isFinite(time) && (canonical === value || canonical.replace(".000Z", "Z") === value);
}
function boundedText(value: unknown, maximum: number): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.length <= maximum &&
    !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value);
}

/** Construct validated draft metadata. Tenant ownership and persistence are server responsibilities. */
export function createNoticeDraft(input: CreateNoticeInput): NoticeDraft {
  if (!plain(input)) throw new TypeError("Notice must be a plain object.");
  const allowed = new Set(["noticeId", "title", "body", "category", "publishAt", "expiresAt", "createdAt"]);
  if (Object.keys(input).some(key => !allowed.has(key))) throw new TypeError("Notice contains unsupported fields.");
  if (typeof input.noticeId !== "string" || !ID.test(input.noticeId)) throw new TypeError("Notice identifier is invalid.");
  if (!boundedText(input.title, 180) || /[<>]/.test(input.title)) throw new TypeError("Notice title must be plain text up to 180 characters.");
  if (!boundedText(input.body, 12000) || /<\s*\/?\s*(script|iframe|object|embed)\b/i.test(input.body)) {
    throw new TypeError("Notice body must be bounded plain text.");
  }
  if (typeof input.category !== "string" || !CATEGORIES.has(input.category)) throw new TypeError("Notice category is invalid.");
  if (!validInstant(input.createdAt)) throw new TypeError("Notice creation time must be a canonical UTC instant.");
  if (input.publishAt !== undefined && !validInstant(input.publishAt)) throw new TypeError("Notice publication time must be a canonical UTC instant.");
  if (input.expiresAt !== undefined && !validInstant(input.expiresAt)) throw new TypeError("Notice expiry time must be a canonical UTC instant.");
  if (input.publishAt && input.expiresAt && Date.parse(input.expiresAt) <= Date.parse(input.publishAt)) {
    throw new TypeError("Notice expiry must be later than publication.");
  }
  return Object.freeze({ schemaVersion: 1, ...input, title: input.title.trim(), body: input.body.trim(), status: "draft" });
}

export interface EvaluateNoticeLifecycleInput {
  readonly currentStatus: NoticeStatus;
  readonly requestedAction: "schedule" | "publish" | "withdraw";
  readonly tenantScopeVerified: boolean;
  readonly hasPublishPermission: boolean;
  readonly hasWithdrawPermission: boolean;
  readonly now: Date;
  readonly publishAt?: Date;
  readonly expiresAt?: Date;
}
/**
 * Pure fail-closed state policy. Callers must derive tenant scope and permissions from
 * authenticated server context, then persist transitions with audit/outbox transactionally.
 * Audience resolution and channel delivery belong to COM-002 and COM-003.
 */
export function evaluateNoticeLifecycle(input: EvaluateNoticeLifecycleInput): NoticeLifecycleDecision {
  if (!plain(input) || !["draft", "scheduled", "published", "withdrawn"].includes(input.currentStatus) ||
      !["schedule", "publish", "withdraw"].includes(input.requestedAction) ||
      typeof input.tenantScopeVerified !== "boolean" || typeof input.hasPublishPermission !== "boolean" ||
      typeof input.hasWithdrawPermission !== "boolean" || !(input.now instanceof Date) ||
      !Number.isFinite(input.now.getTime()) ||
      (input.publishAt !== undefined && (!(input.publishAt instanceof Date) || !Number.isFinite(input.publishAt.getTime()))) ||
      (input.expiresAt !== undefined && (!(input.expiresAt instanceof Date) || !Number.isFinite(input.expiresAt.getTime()))) ||
      (input.publishAt && input.expiresAt && input.expiresAt.getTime() <= input.publishAt.getTime())) {
    return { allowed: false, code: "INVALID_INPUT" };
  }
  if (!input.tenantScopeVerified) return { allowed: false, code: "TENANT_SCOPE_REQUIRED" };
  if (input.requestedAction === "withdraw" && input.currentStatus === "withdrawn") {
    return { allowed: true, action: "unchanged", status: "withdrawn" };
  }
  if (input.requestedAction === "publish" && input.currentStatus === "published") {
    return { allowed: true, action: "unchanged", status: "published" };
  }
  if (input.requestedAction === "withdraw") {
    if (!input.hasWithdrawPermission) return { allowed: false, code: "NOTICE_WITHDRAW_PERMISSION_REQUIRED" };
    if (input.currentStatus !== "scheduled" && input.currentStatus !== "published") {
      return { allowed: false, code: "NOTICE_CANNOT_BE_WITHDRAWN" };
    }
    return { allowed: true, action: "withdraw", status: "withdrawn" };
  }
  if (!input.hasPublishPermission) return { allowed: false, code: "NOTICE_PUBLISH_PERMISSION_REQUIRED" };
  if (input.requestedAction === "schedule") {
    if (input.currentStatus !== "draft") return { allowed: false, code: "NOTICE_CANNOT_BE_SCHEDULED" };
    if (!input.publishAt || input.publishAt.getTime() <= input.now.getTime()) {
      return { allowed: false, code: "FUTURE_PUBLICATION_TIME_REQUIRED" };
    }
    if (input.expiresAt && input.expiresAt.getTime() <= input.publishAt.getTime()) {
      return { allowed: false, code: "NOTICE_EXPIRY_MUST_FOLLOW_PUBLICATION" };
    }
    return { allowed: true, action: "schedule", status: "scheduled" };
  }
  if (input.currentStatus !== "draft" && input.currentStatus !== "scheduled") {
    return { allowed: false, code: "NOTICE_CANNOT_BE_PUBLISHED" };
  }
  if (input.publishAt && input.publishAt.getTime() > input.now.getTime()) {
    return { allowed: false, code: "NOTICE_PUBLICATION_NOT_DUE" };
  }
  if (input.expiresAt && input.expiresAt.getTime() <= input.now.getTime()) {
    return { allowed: false, code: "NOTICE_EXPIRED" };
  }
  return { allowed: true, action: "publish", status: "published" };
}
