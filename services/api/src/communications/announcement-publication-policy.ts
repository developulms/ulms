import { BadRequestException } from "@nestjs/common";

const ID = /^[A-Za-z0-9][A-Za-z0-9._:@/-]{0,127}$/;
const LOCALE_MAX = 64;
const TITLE_MAX = 180;
const BODY_MAX = 12000;

export type AnnouncementStatus = "draft" | "pendingApproval" | "scheduled" | "published" | "withdrawn";
export type AnnouncementAction = "submit" | "approve" | "publish" | "withdraw";

export interface AnnouncementApproval {
  readonly approvalId: string;
  readonly approvedBy: string;
  readonly approvedAt: string;
}
export interface AnnouncementPublication {
  readonly announcementId: string;
  readonly tenantId: string;
  readonly createdBy: string;
  readonly audienceId: string;
  readonly version: number;
  readonly title: string;
  readonly body: string;
  readonly locale: string;
  readonly scheduledAt: string | null;
  readonly status: AnnouncementStatus;
  readonly approval?: AnnouncementApproval;
  readonly submittedAt?: string;
  readonly publishedAt?: string;
  readonly withdrawnAt?: string;
  readonly withdrawalReason?: string;
}
export interface AnnouncementTransitionInput {
  readonly action: AnnouncementAction;
  readonly actorId: string;
  readonly expectedVersion: number;
  readonly at: string;
  readonly approvalId?: string;
  readonly reason?: string;
}
export interface AnnouncementTransitionResult {
  readonly allowed: boolean;
  readonly code: string;
  readonly announcement: AnnouncementPublication;
}

function strictRecord(value: unknown, allowed: readonly string[], field: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new BadRequestException(field + " must be a plain object.");
  }
  let prototype: object | null;
  let keys: (string | symbol)[];
  let descriptors: PropertyDescriptorMap;
  try {
    prototype = Object.getPrototypeOf(value);
    keys = Reflect.ownKeys(value);
    descriptors = Object.getOwnPropertyDescriptors(value);
  } catch {
    throw new BadRequestException(field + " must be a safely readable plain object.");
  }
  if (prototype !== Object.prototype && prototype !== null) {
    throw new BadRequestException(field + " must be a plain object.");
  }
  if (keys.some(key => typeof key !== "string" || !allowed.includes(key))) {
    throw new BadRequestException(field + " contains unsupported fields.");
  }
  const snapshot: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const key of keys as string[]) {
    const descriptor = descriptors[key];
    if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
      throw new BadRequestException(field + " must contain only enumerable data properties.");
    }
    snapshot[key] = descriptor.value;
  }
  return snapshot;
}
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function identifier(value: unknown, field: string): string {
  if (typeof value !== "string" || !ID.test(value) || value.trim() !== value) {
    throw new BadRequestException(field + " must be a valid identifier.");
  }
  return value;
}
function timestamp(value: unknown, field: string): string {
  if (typeof value !== "string" || value.length > 40) {
    throw new BadRequestException(field + " must be a canonical ISO timestamp.");
  }
  const parsed = new Date(value);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString() !== value) {
    throw new BadRequestException(field + " must be a canonical ISO timestamp.");
  }
  return value;
}
function boundedText(value: unknown, field: string, maximum: number): string {
  if (typeof value !== "string" || value.trim() !== value || value.length < 1 || value.length > maximum) {
    throw new BadRequestException(field + " must be non-empty trimmed text of at most " + maximum + " characters.");
  }
  return value;
}
function normalizeLocale(value: unknown): string {
  if (typeof value !== "string" || value.length > LOCALE_MAX) {
    throw new BadRequestException("Announcement locale is invalid.");
  }
  try {
    const locales = Intl.getCanonicalLocales(value);
    if (locales.length !== 1) throw new Error("one locale required");
    return locales[0];
  } catch {
    throw new BadRequestException("Announcement locale must be a valid BCP 47 language tag.");
  }
}

/** Build an immutable tenant-bound draft. Authorization and audience ownership are verified by the service layer. */
export function normalizeAnnouncementDraft(input: unknown): AnnouncementPublication {
  const record = strictRecord(input, ["announcementId", "tenantId", "createdBy", "audienceId", "version", "title", "body", "locale", "scheduledAt"], "Announcement draft");
  if (typeof record.version !== "number" || !Number.isSafeInteger(record.version) || record.version !== 1) {
    throw new BadRequestException("A new announcement draft must start at version 1.");
  }
  const scheduledAt = record.scheduledAt === undefined || record.scheduledAt === null
    ? null : timestamp(record.scheduledAt, "scheduledAt");
  return Object.freeze({
    announcementId: identifier(record.announcementId, "announcementId"),
    tenantId: identifier(record.tenantId, "tenantId"),
    createdBy: identifier(record.createdBy, "createdBy"),
    audienceId: identifier(record.audienceId, "audienceId"),
    version: 1,
    title: boundedText(record.title, "Announcement title", TITLE_MAX),
    body: boundedText(record.body, "Announcement body", BODY_MAX),
    locale: normalizeLocale(record.locale),
    scheduledAt,
    status: "draft"
  });
}

function normalizeExistingApproval(value: unknown, createdBy: string): AnnouncementApproval | undefined {
  if (value === undefined) return undefined;
  const record = strictRecord(value, ["approvalId", "approvedBy", "approvedAt"], "Persisted announcement approval");
  const approvalId = identifier(record.approvalId, "approvalId");
  const approvedBy = identifier(record.approvedBy, "approvedBy");
  const approvedAt = timestamp(record.approvedAt, "approvedAt");
  if (approvedBy === createdBy) {
    throw new BadRequestException("Persisted announcement approval must be independent of its creator.");
  }
  return Object.freeze({ approvalId, approvedBy, approvedAt });
}

/** Deterministic lifecycle policy. The caller must enforce tenant scope, RBAC/ABAC, audience ownership, audit and outbox persistence. */
export function evaluateAnnouncementTransition(
  current: AnnouncementPublication,
  input: AnnouncementTransitionInput
): AnnouncementTransitionResult {
  const currentRecord = strictRecord(current, [
    "announcementId", "tenantId", "createdBy", "audienceId", "version", "title", "body", "locale",
    "scheduledAt", "status", "approval", "submittedAt", "publishedAt", "withdrawnAt", "withdrawalReason"
  ], "Announcement transition context") as unknown as AnnouncementPublication;
  const inputRecord = strictRecord(input, ["action", "actorId", "expectedVersion", "at", "approvalId", "reason"],
    "Announcement transition input") as unknown as AnnouncementTransitionInput;
  const currentStatuses = ["draft", "pendingApproval", "scheduled", "published", "withdrawn"];
  const allowedInputKeys = new Set(["action", "actorId", "expectedVersion", "at", "approvalId", "reason"]);
  if (!ID.test(currentRecord.tenantId) || !ID.test(currentRecord.announcementId) ||
      !ID.test(currentRecord.createdBy) || !ID.test(currentRecord.audienceId) ||
      !Number.isSafeInteger(currentRecord.version) || currentRecord.version < 1 ||
      !currentStatuses.includes(currentRecord.status) ||
      (currentRecord.scheduledAt !== null && currentRecord.scheduledAt !== undefined && !timestamp(currentRecord.scheduledAt, "scheduledAt")) ||
      Object.keys(input).some(key => !allowedInputKeys.has(key))) {
    throw new BadRequestException("Announcement transition context is invalid.");
  }
  const approval = normalizeExistingApproval(currentRecord.approval, currentRecord.createdBy);
  if ((currentRecord.status === "scheduled" || currentRecord.status === "published") && !approval) {
    throw new BadRequestException("Scheduled or published announcements require valid independent approval evidence.");
  }
  if ((currentRecord.status === "draft" || currentRecord.status === "pendingApproval") && approval) {
    throw new BadRequestException("Unapproved announcement states cannot contain approval evidence.");
  }
  if (currentRecord.status === "scheduled" && !currentRecord.scheduledAt) {
    throw new BadRequestException("Scheduled announcements require a publication timestamp.");
  }
  const safeCurrent = Object.freeze({ ...current, ...(approval ? { approval } : {}) });
  const deny = (code: string): AnnouncementTransitionResult => ({ allowed: false, code, announcement: safeCurrent });
  if (!ID.test(inputRecord.actorId) || inputRecord.actorId.trim() !== inputRecord.actorId ||
      typeof inputRecord.expectedVersion !== "number" || !Number.isSafeInteger(inputRecord.expectedVersion) ||
      inputRecord.expectedVersion < 0 || !timestamp(inputRecord.at, "at") ||
      !["submit", "approve", "publish", "withdraw"].includes(inputRecord.action)) {
    throw new BadRequestException("Announcement transition input is invalid.");
  }
  if (inputRecord.expectedVersion !== currentRecord.version) return deny("ANNOUNCEMENT_VERSION_CONFLICT");
  if (currentRecord.status === "withdrawn") return deny("ANNOUNCEMENT_WITHDRAWN");
  const next = (changes: Partial<AnnouncementPublication>, code: string): AnnouncementTransitionResult => ({
    allowed: true,
    code,
    announcement: Object.freeze({ ...safeCurrent, ...changes, version: currentRecord.version + 1 })
  });

  if (inputRecord.action === "submit") {
    if (currentRecord.status !== "draft") return deny("ANNOUNCEMENT_NOT_DRAFT");
    if (inputRecord.actorId !== currentRecord.createdBy) return deny("ANNOUNCEMENT_SUBMITTER_MISMATCH");
    return next({ status: "pendingApproval", submittedAt: inputRecord.at }, "ANNOUNCEMENT_SUBMITTED");
  }
  if (inputRecord.action === "approve") {
    if (currentRecord.status !== "pendingApproval") return deny("ANNOUNCEMENT_NOT_PENDING_APPROVAL");
    if (inputRecord.actorId === currentRecord.createdBy) return deny("ANNOUNCEMENT_INDEPENDENT_APPROVAL_REQUIRED");
    if (typeof inputRecord.approvalId !== "string" || !ID.test(inputRecord.approvalId)) {
      throw new BadRequestException("A valid announcement approval reference is required.");
    }
    const approval = Object.freeze({ approvalId: inputRecord.approvalId, approvedBy: inputRecord.actorId, approvedAt: inputRecord.at });
    if (currentRecord.scheduledAt && new Date(currentRecord.scheduledAt).getTime() > new Date(inputRecord.at).getTime()) {
      return next({ approval, status: "scheduled" }, "ANNOUNCEMENT_SCHEDULED");
    }
    return next({ approval, status: "published", publishedAt: inputRecord.at }, "ANNOUNCEMENT_PUBLISHED");
  }
  if (inputRecord.action === "publish") {
    if (currentRecord.status !== "scheduled" || !currentRecord.approval) return deny("ANNOUNCEMENT_NOT_APPROVED_OR_SCHEDULED");
    if (!currentRecord.scheduledAt || new Date(inputRecord.at).getTime() < new Date(currentRecord.scheduledAt).getTime()) {
      return deny("ANNOUNCEMENT_NOT_DUE");
    }
    return next({ status: "published", publishedAt: inputRecord.at }, "ANNOUNCEMENT_PUBLISHED");
  }
  if (typeof inputRecord.reason !== "string" || inputRecord.reason.trim() !== inputRecord.reason || inputRecord.reason.length < 12 || inputRecord.reason.length > 500) {
    throw new BadRequestException("Announcement withdrawal requires an auditable reason of 12 to 500 characters.");
  }
  return next({ status: "withdrawn", withdrawnAt: inputRecord.at, withdrawalReason: inputRecord.reason }, "ANNOUNCEMENT_WITHDRAWN");
}
