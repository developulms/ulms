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

function isRecord(value: unknown): value is Record<string, unknown> {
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
  if (!isRecord(input)) throw new BadRequestException("Announcement draft must be an object.");
  const allowed = new Set(["announcementId", "tenantId", "createdBy", "audienceId", "version", "title", "body", "locale", "scheduledAt"]);
  if (Object.keys(input).some(key => !allowed.has(key))) {
    throw new BadRequestException("Announcement draft contains unsupported fields.");
  }
  if (typeof input.version !== "number" || !Number.isSafeInteger(input.version) || input.version !== 1) {
    throw new BadRequestException("A new announcement draft must start at version 1.");
  }
  const scheduledAt = input.scheduledAt === undefined || input.scheduledAt === null
    ? null : timestamp(input.scheduledAt, "scheduledAt");
  return Object.freeze({
    announcementId: identifier(input.announcementId, "announcementId"),
    tenantId: identifier(input.tenantId, "tenantId"),
    createdBy: identifier(input.createdBy, "createdBy"),
    audienceId: identifier(input.audienceId, "audienceId"),
    version: 1,
    title: boundedText(input.title, "Announcement title", TITLE_MAX),
    body: boundedText(input.body, "Announcement body", BODY_MAX),
    locale: normalizeLocale(input.locale),
    scheduledAt,
    status: "draft"
  });
}

function normalizeExistingApproval(value: unknown, createdBy: string): AnnouncementApproval | undefined {
  if (value === undefined) return undefined;
  if (!isRecord(value)) {
    throw new BadRequestException("Persisted announcement approval is invalid.");
  }
  const allowed = new Set(["approvalId", "approvedBy", "approvedAt"]);
  if (Object.keys(value).some(key => !allowed.has(key))) {
    throw new BadRequestException("Persisted announcement approval contains unsupported fields.");
  }
  const approvalId = identifier(value.approvalId, "approvalId");
  const approvedBy = identifier(value.approvedBy, "approvedBy");
  const approvedAt = timestamp(value.approvedAt, "approvedAt");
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
  if (!isRecord(current) || !isRecord(input)) {
    throw new BadRequestException("Announcement transition context is invalid.");
  }
  const currentStatuses = ["draft", "pendingApproval", "scheduled", "published", "withdrawn"];
  const allowedInputKeys = new Set(["action", "actorId", "expectedVersion", "at", "approvalId", "reason"]);
  if (!ID.test(current.tenantId) || !ID.test(current.announcementId) ||
      !ID.test(current.createdBy) || !ID.test(current.audienceId) ||
      !Number.isSafeInteger(current.version) || current.version < 1 ||
      !currentStatuses.includes(current.status) ||
      (current.scheduledAt !== null && current.scheduledAt !== undefined && !timestamp(current.scheduledAt, "scheduledAt")) ||
      Object.keys(input).some(key => !allowedInputKeys.has(key))) {
    throw new BadRequestException("Announcement transition context is invalid.");
  }
  const approval = normalizeExistingApproval(current.approval, current.createdBy);
  if ((current.status === "scheduled" || current.status === "published") && !approval) {
    throw new BadRequestException("Scheduled or published announcements require valid independent approval evidence.");
  }
  if ((current.status === "draft" || current.status === "pendingApproval") && approval) {
    throw new BadRequestException("Unapproved announcement states cannot contain approval evidence.");
  }
  if (current.status === "scheduled" && !current.scheduledAt) {
    throw new BadRequestException("Scheduled announcements require a publication timestamp.");
  }
  const safeCurrent = Object.freeze({ ...current, ...(approval ? { approval } : {}) });
  const deny = (code: string): AnnouncementTransitionResult => ({ allowed: false, code, announcement: safeCurrent });
  if (!ID.test(input.actorId) || input.actorId.trim() !== input.actorId ||
      typeof input.expectedVersion !== "number" || !Number.isSafeInteger(input.expectedVersion) ||
      input.expectedVersion < 0 || !timestamp(input.at, "at") ||
      !["submit", "approve", "publish", "withdraw"].includes(input.action)) {
    throw new BadRequestException("Announcement transition input is invalid.");
  }
  if (input.expectedVersion !== current.version) return deny("ANNOUNCEMENT_VERSION_CONFLICT");
  if (current.status === "withdrawn") return deny("ANNOUNCEMENT_WITHDRAWN");
  const next = (changes: Partial<AnnouncementPublication>, code: string): AnnouncementTransitionResult => ({
    allowed: true,
    code,
    announcement: Object.freeze({ ...safeCurrent, ...changes, version: current.version + 1 })
  });

  if (input.action === "submit") {
    if (current.status !== "draft") return deny("ANNOUNCEMENT_NOT_DRAFT");
    if (input.actorId !== current.createdBy) return deny("ANNOUNCEMENT_SUBMITTER_MISMATCH");
    return next({ status: "pendingApproval", submittedAt: input.at }, "ANNOUNCEMENT_SUBMITTED");
  }
  if (input.action === "approve") {
    if (current.status !== "pendingApproval") return deny("ANNOUNCEMENT_NOT_PENDING_APPROVAL");
    if (input.actorId === current.createdBy) return deny("ANNOUNCEMENT_INDEPENDENT_APPROVAL_REQUIRED");
    if (typeof input.approvalId !== "string" || !ID.test(input.approvalId)) {
      throw new BadRequestException("A valid announcement approval reference is required.");
    }
    const approval = Object.freeze({ approvalId: input.approvalId, approvedBy: input.actorId, approvedAt: input.at });
    if (current.scheduledAt && new Date(current.scheduledAt).getTime() > new Date(input.at).getTime()) {
      return next({ approval, status: "scheduled" }, "ANNOUNCEMENT_SCHEDULED");
    }
    return next({ approval, status: "published", publishedAt: input.at }, "ANNOUNCEMENT_PUBLISHED");
  }
  if (input.action === "publish") {
    if (current.status !== "scheduled" || !current.approval) return deny("ANNOUNCEMENT_NOT_APPROVED_OR_SCHEDULED");
    if (!current.scheduledAt || new Date(input.at).getTime() < new Date(current.scheduledAt).getTime()) {
      return deny("ANNOUNCEMENT_NOT_DUE");
    }
    return next({ status: "published", publishedAt: input.at }, "ANNOUNCEMENT_PUBLISHED");
  }
  if (typeof input.reason !== "string" || input.reason.trim() !== input.reason || input.reason.length < 12 || input.reason.length > 500) {
    throw new BadRequestException("Announcement withdrawal requires an auditable reason of 12 to 500 characters.");
  }
  return next({ status: "withdrawn", withdrawnAt: input.at, withdrawalReason: input.reason }, "ANNOUNCEMENT_WITHDRAWN");
}
