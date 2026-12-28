import { types as utilTypes } from "node:util";
const FORMATS = new Set(["csv", "xlsx", "pdf"]);
const FREQUENCIES = new Set(["daily", "weekly", "monthly"]);
const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/;
const OPAQUE_REFERENCE = /^ref_[A-Za-z0-9_-]{8,120}$/;
const IDEMPOTENCY = /^[A-Za-z0-9][A-Za-z0-9._:-]{15,127}$/;
const PERMISSION = /^[a-z][a-z0-9]*(?:[._:-][a-z0-9]+){0,7}$/;
const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const CONTROL = /[\u0000-\u001f\u007f]/;

function fail(message: string): never { throw new TypeError(message); }

function strictRecord(value: unknown, allowed: readonly string[], required: readonly string[], field: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value) || utilTypes.isProxy(value)) fail(field + " must be a plain object.");
  try {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) fail(field + " must be a plain object.");
    const snapshot: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    const keys = Reflect.ownKeys(value);
    if (keys.some(key => typeof key !== "string" || !allowed.includes(key))) fail(field + " contains unsupported properties.");
    for (const key of keys as string[]) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || descriptor.enumerable !== true || !("value" in descriptor)) fail(field + " must contain only enumerable data properties.");
      snapshot[key] = descriptor.value;
    }
    for (const key of required) if (!Object.prototype.hasOwnProperty.call(snapshot, key)) fail(field + " is missing " + key + ".");
    return snapshot;
  } catch (error) {
    if (error instanceof TypeError) throw error;
    fail(field + " could not be safely inspected.");
  }
}
function boundedString(value: unknown, field: string, min: number, max: number): string {
  if (typeof value !== "string" || value.trim().length < min || value.trim().length > max || CONTROL.test(value)) fail(field + " must be bounded plain text.");
  return value.trim();
}

function identifier(value: unknown, field: string): string {
  const result = boundedString(value, field, 1, 128);
  if (!IDENTIFIER.test(result)) fail(field + " is invalid.");
  return result;
}

function positiveInteger(value: unknown, field: string, min: number, max: number): number {
  if (!Number.isSafeInteger(value) || (value as number) < min || (value as number) > max) fail(field + " is outside its permitted range.");
  return value as number;
}

function strictStringArray(value: unknown, field: string, min: number, max: number, pattern: RegExp): string[] {
  if (utilTypes.isProxy(value) || !Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype || value.length < min || value.length > max) fail(field + " must be a bounded ordinary array.");
  const keys = Reflect.ownKeys(value);
  if (keys.length !== value.length + 1 || !keys.includes("length")) fail(field + " must be dense and contain no extra properties.");
  const result: string[] = [];
  for (let index = 0; index < value.length; index++) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (!descriptor || descriptor.enumerable !== true || !("value" in descriptor)) fail(field + " cannot contain holes or accessors.");
    const item = descriptor.value;
    if (typeof item !== "string" || !pattern.test(item)) fail(field + " contains an invalid value.");
    result.push(item);
  }
  if (new Set(result).size !== result.length) fail(field + " must not contain duplicates.");
  return result;
}

function referenceArray(value: unknown, field: string, min: number, max: number): string[] {
  return strictStringArray(value, field, min, max, OPAQUE_REFERENCE);
}

function canonicalInstant(value: unknown, field: string, now: Date, mustBeFuture = false): string {
  if (typeof value !== "string") fail(field + " must be a canonical UTC timestamp.");
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed) || new Date(parsed).toISOString() !== value || (mustBeFuture && parsed <= now.getTime())) fail(field + " must be a valid canonical UTC timestamp" + (mustBeFuture ? " in the future." : "."));
  return value;
}

function trustedContext(value: unknown) {
  const source = strictRecord(value,
    ["tenantId", "subjectId", "permittedReportIds", "grantedPermissions", "allowedFormats", "allowedRecipientReferences", "maxRows", "maxBytes", "maxRecipients", "maxRetentionDays", "schedulingEnabled", "maxScheduleDays", "approval"],
    ["tenantId", "subjectId", "permittedReportIds", "grantedPermissions", "allowedFormats", "allowedRecipientReferences", "maxRows", "maxBytes", "maxRecipients", "maxRetentionDays", "schedulingEnabled", "maxScheduleDays"],
    "Trusted export context");
  const permittedReportIds = strictStringArray(source.permittedReportIds, "permittedReportIds", 1, 100, IDENTIFIER);
  const grantedPermissions = strictStringArray(source.grantedPermissions, "grantedPermissions", 1, 100, PERMISSION);
  const allowedFormats = strictStringArray(source.allowedFormats, "allowedFormats", 1, 3, /^[a-z]+$/);
  if (allowedFormats.some(format => !FORMATS.has(format))) fail("Trusted export formats are invalid.");
  if (typeof source.schedulingEnabled !== "boolean") fail("Trusted scheduling permission must be boolean.");
  return {
    tenantId: identifier(source.tenantId, "tenantId"),
    subjectId: identifier(source.subjectId, "subjectId"),
    permittedReportIds,
    grantedPermissions,
    allowedFormats,
    allowedRecipientReferences: referenceArray(source.allowedRecipientReferences, "trusted recipients", 1, 100),
    maxRows: positiveInteger(source.maxRows, "maxRows", 1, 10000),
    maxBytes: positiveInteger(source.maxBytes, "maxBytes", 1024, 100 * 1024 * 1024),
    maxRecipients: positiveInteger(source.maxRecipients, "maxRecipients", 1, 20),
    maxRetentionDays: positiveInteger(source.maxRetentionDays, "maxRetentionDays", 1, 90),
    schedulingEnabled: source.schedulingEnabled,
    maxScheduleDays: positiveInteger(source.maxScheduleDays, "maxScheduleDays", 1, 366),
    approval: source.approval
  };
}

function reportSnapshot(value: unknown) {
  const source = strictRecord(value,
    ["tenantId", "reportId", "version", "lifecycle", "maxRows", "visibility", "minimumCohortSize", "columns", "requiredPermissions"],
    ["tenantId", "reportId", "version", "lifecycle", "maxRows", "visibility", "minimumCohortSize", "columns", "requiredPermissions"],
    "Report definition snapshot");
  const version = boundedString(source.version, "report version", 5, 32);
  if (!SEMVER.test(version)) fail("Report version must use semantic versioning.");
  if (source.lifecycle !== "active") fail("Only an active report definition can be exported.");
  if (source.visibility !== "tenant_private" && source.visibility !== "platform_aggregate_only") fail("Report visibility is invalid.");
  if (utilTypes.isProxy(source.columns) || !Array.isArray(source.columns) || Object.getPrototypeOf(source.columns) !== Array.prototype || source.columns.length < 1 || source.columns.length > 40) fail("Report columns are invalid.");
  const columnKeys = Reflect.ownKeys(source.columns);
  if (columnKeys.length !== source.columns.length + 1 || !columnKeys.includes("length")) fail("Report columns must be dense and contain no extra properties.");
  const classifications: string[] = [];
  for (let index = 0; index < source.columns.length; index++) {
    const descriptor = Object.getOwnPropertyDescriptor(source.columns, String(index));
    if (!descriptor || descriptor.enumerable !== true || !("value" in descriptor)) fail("Report columns cannot contain holes or accessors.");
    const item = strictRecord(descriptor.value, ["classification"], ["classification"], "Report column " + index);
    if (item.classification !== "public" && item.classification !== "internal" && item.classification !== "confidential") fail("Report column classification is invalid.");
    classifications.push(item.classification as string);
  }
  const minimumCohortSize = positiveInteger(source.minimumCohortSize, "minimumCohortSize", 1, 100000);
  if (source.visibility === "platform_aggregate_only" && minimumCohortSize < 10) fail("Platform aggregate exports require a cohort threshold of at least 10.");
  const requiredPermissions = strictStringArray(source.requiredPermissions, "requiredPermissions", 1, 20, PERMISSION);
  return {
    tenantId: identifier(source.tenantId, "report tenantId"),
    reportId: identifier(source.reportId, "reportId"),
    version,
    maxRows: positiveInteger(source.maxRows, "report maxRows", 1, 10000),
    visibility: source.visibility,
    minimumCohortSize,
    classifications,
    requiredPermissions
  };
}

function validatePersistedSchedule(value: unknown, now: Date): boolean {
  if (value === null) return true;
  try {
    const source = strictRecord(value, ["frequency", "timeUtc", "startsAt", "endsAt"], ["frequency", "timeUtc", "startsAt", "endsAt"], "Persisted schedule");
    if (typeof source.frequency !== "string" || !FREQUENCIES.has(source.frequency) || typeof source.timeUtc !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(source.timeUtc)) return false;
    const startsAt = canonicalInstant(source.startsAt, "schedule startsAt", now);
    const endsAt = canonicalInstant(source.endsAt, "schedule endsAt", now);
    const span = Date.parse(endsAt) - Date.parse(startsAt);
    return span > 0 && span <= 366 * 86400000 && Date.parse(endsAt) > now.getTime();
  } catch { return false; }
}

function validateSchedule(value: unknown, now: Date, maxDays: number) {
  if (value === undefined || value === null) return null;
  const source = strictRecord(value, ["frequency", "timeUtc", "startsAt", "endsAt"], ["frequency", "timeUtc", "startsAt", "endsAt"], "Schedule");
  if (typeof source.frequency !== "string" || !FREQUENCIES.has(source.frequency)) fail("Schedule frequency is unsupported.");
  if (typeof source.timeUtc !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(source.timeUtc)) fail("Schedule time must use UTC HH:mm.");
  const startsAt = canonicalInstant(source.startsAt, "schedule startsAt", now, true);
  const endsAt = canonicalInstant(source.endsAt, "schedule endsAt", now, true);
  const span = Date.parse(endsAt) - Date.parse(startsAt);
  if (span <= 0 || span > maxDays * 86400000) fail("Schedule duration exceeds the permitted window.");
  return Object.freeze({ frequency: source.frequency, timeUtc: source.timeUtc, startsAt, endsAt });
}

/** Builds a metadata-only export request; execution must re-authorize all data and recipients. */
export function createSecureExportRequestPlan(input: unknown, trustedExportContext: unknown, reportDefinition: unknown, now = new Date()) {
  const context = trustedContext(trustedExportContext);
  const report = reportSnapshot(reportDefinition);
  if (report.tenantId !== context.tenantId) fail("Report definition crossed the trusted tenant boundary.");
  if (!context.permittedReportIds.includes(report.reportId) || report.requiredPermissions.some(permission => !context.grantedPermissions.includes(permission))) fail("Requester is not authorized to export this report.");
  const request = strictRecord(input, ["format", "purpose", "recipientReferences", "retentionDays", "idempotencyKey", "schedule"],
    ["format", "purpose", "recipientReferences", "retentionDays", "idempotencyKey"], "Export request");
  if (typeof request.format !== "string" || !FORMATS.has(request.format) || !context.allowedFormats.includes(request.format)) fail("Export format is not permitted.");
  const purpose = boundedString(request.purpose, "purpose", 10, 240);
  const recipients = referenceArray(request.recipientReferences, "recipientReferences", 1, context.maxRecipients);
  if (recipients.some(reference => !context.allowedRecipientReferences.includes(reference))) fail("One or more recipients are outside the trusted recipient policy.");
  const retentionDays = positiveInteger(request.retentionDays, "retentionDays", 1, context.maxRetentionDays);
  const idempotencyKey = boundedString(request.idempotencyKey, "idempotencyKey", 16, 128);
  if (!IDEMPOTENCY.test(idempotencyKey)) fail("Idempotency key is invalid.");
  const schedule = validateSchedule(request.schedule, now, context.maxScheduleDays);
  if (schedule && !context.schedulingEnabled) fail("Scheduled exports are not enabled for this requester.");
  const requiresApproval = report.classifications.includes("confidential") || report.visibility === "platform_aggregate_only";
  let approvalStatus: "not_required" | "pending" | "approved" = "not_required";
  let approvalReference: string | null = null;
  if (requiresApproval) {
    approvalStatus = "pending";
    if (context.approval !== undefined && context.approval !== null) {
      const approval = strictRecord(context.approval,
        ["status", "tenantId", "reportId", "reportVersion", "requesterSubjectId", "approverSubjectId", "approvalReference", "expiresAt"],
        ["status", "tenantId", "reportId", "reportVersion", "requesterSubjectId", "approverSubjectId", "approvalReference", "expiresAt"], "Trusted export approval");
      const expiresAt = canonicalInstant(approval.expiresAt, "approval expiresAt", now, true);
      const approverSubjectId = identifier(approval.approverSubjectId, "approverSubjectId");
      if (approval.status === "approved" && approval.tenantId === context.tenantId && approval.reportId === report.reportId &&
          approval.reportVersion === report.version && approval.requesterSubjectId === context.subjectId &&
          approverSubjectId !== context.subjectId && typeof approval.approvalReference === "string" &&
          OPAQUE_REFERENCE.test(approval.approvalReference) && expiresAt) { approvalStatus = "approved"; approvalReference = approval.approvalReference; }
    }
  }
  return Object.freeze({
    schemaVersion: 1,
    tenantId: context.tenantId,
    requesterSubjectId: context.subjectId,
    reportId: report.reportId,
    reportVersion: report.version,
    format: request.format,
    purpose,
    recipientReferences: Object.freeze(recipients),
    retentionDays,
    idempotencyKey,
    schedule,
    rowLimit: Math.min(report.maxRows, context.maxRows),
    byteLimit: context.maxBytes,
    visibility: report.visibility,
    containsConfidentialColumns: report.classifications.includes("confidential"),
    minimumCohortSize: report.minimumCohortSize,
    requiresApproval,
    approvalStatus,
    approvalReference,
    canQueue: approvalStatus !== "pending",
    reauthorizeAtExecution: true as const,
    reauthorizeRecipientsAtDelivery: true as const,
    encryptArtifactAtRest: true as const,
    requireIntegrityDigest: true as const,
    privateArtifactOnly: true as const,
    publicUrlForbidden: true as const,
    formulaInjectionProtectionRequired: request.format === "csv" || request.format === "xlsx",
    macrosAndActiveContentForbidden: request.format === "xlsx" || request.format === "pdf",
    auditWithoutReportRows: true as const
  });
}

/** Re-evaluates persisted export metadata against current tenant/report/permission state. */
export function evaluateSecureExportExecution(plan: unknown, trustedExecutionContext: unknown, now = new Date()) {
  const source = strictRecord(plan,
    ["schemaVersion", "tenantId", "requesterSubjectId", "reportId", "reportVersion", "format", "purpose", "recipientReferences", "retentionDays", "idempotencyKey", "schedule", "rowLimit", "byteLimit", "visibility", "containsConfidentialColumns", "minimumCohortSize", "requiresApproval", "approvalStatus", "approvalReference", "canQueue", "reauthorizeAtExecution", "reauthorizeRecipientsAtDelivery", "encryptArtifactAtRest", "requireIntegrityDigest", "privateArtifactOnly", "publicUrlForbidden", "formulaInjectionProtectionRequired", "macrosAndActiveContentForbidden", "auditWithoutReportRows"],
    ["schemaVersion", "tenantId", "requesterSubjectId", "reportId", "reportVersion", "format", "purpose", "recipientReferences", "retentionDays", "idempotencyKey", "schedule", "rowLimit", "byteLimit", "visibility", "containsConfidentialColumns", "minimumCohortSize", "requiresApproval", "approvalStatus", "approvalReference", "canQueue", "reauthorizeAtExecution", "reauthorizeRecipientsAtDelivery", "encryptArtifactAtRest", "requireIntegrityDigest", "privateArtifactOnly", "publicUrlForbidden", "formulaInjectionProtectionRequired", "macrosAndActiveContentForbidden", "auditWithoutReportRows"], "Export plan");
  const context = strictRecord(trustedExecutionContext,
    ["tenantId", "requesterSubjectId", "reportId", "reportVersion", "reportActive", "requesterActive", "permissionGranted", "recipientReferences", "approvalStillValid", "approvalReference", "cohortSize"],
    ["tenantId", "requesterSubjectId", "reportId", "reportVersion", "reportActive", "requesterActive", "permissionGranted", "recipientReferences", "approvalStillValid", "approvalReference"], "Trusted execution context");
  const recipients = referenceArray(source.recipientReferences, "plan recipients", 1, 20);
  const currentRecipients = referenceArray(context.recipientReferences, "current recipients", 1, 20);
  const approvalStatus = source.approvalStatus;
  const requiresApproval = source.requiresApproval === true;
  const confidentialityValid = typeof source.containsConfidentialColumns === "boolean" && requiresApproval === (source.containsConfidentialColumns || source.visibility === "platform_aggregate_only");
  const scheduleValid = validatePersistedSchedule(source.schedule, now);
  const approvalValid = requiresApproval ? approvalStatus === "approved" && context.approvalStillValid === true && typeof source.approvalReference === "string" && OPAQUE_REFERENCE.test(source.approvalReference) && source.approvalReference === context.approvalReference : approvalStatus === "not_required" && source.approvalReference === null;
  const aggregateValid = source.visibility !== "platform_aggregate_only" ||
    (Number.isSafeInteger(context.cohortSize) && (context.cohortSize as number) >= (source.minimumCohortSize as number));
  const flagsValid = typeof source.requiresApproval === "boolean" && source.canQueue === (approvalStatus !== "pending") && source.reauthorizeAtExecution === true &&
    source.reauthorizeRecipientsAtDelivery === true && source.encryptArtifactAtRest === true && source.requireIntegrityDigest === true &&
    source.privateArtifactOnly === true && source.publicUrlForbidden === true && source.auditWithoutReportRows === true;
  const valid = source.schemaVersion === 1 && IDENTIFIER.test(String(source.tenantId)) &&
    IDENTIFIER.test(String(source.requesterSubjectId)) && IDENTIFIER.test(String(source.reportId)) &&
    typeof source.reportVersion === "string" && SEMVER.test(source.reportVersion) &&
    typeof source.format === "string" && FORMATS.has(source.format) &&
    typeof source.purpose === "string" && source.purpose.trim().length >= 10 && source.purpose.length <= 240 &&
    Number.isSafeInteger(source.retentionDays) && (source.retentionDays as number) >= 1 && (source.retentionDays as number) <= 90 &&
    typeof source.idempotencyKey === "string" && IDEMPOTENCY.test(source.idempotencyKey) &&
    Number.isSafeInteger(source.rowLimit) && (source.rowLimit as number) >= 1 && (source.rowLimit as number) <= 10000 &&
    Number.isSafeInteger(source.byteLimit) && (source.byteLimit as number) >= 1024 && (source.byteLimit as number) <= 100 * 1024 * 1024 &&
    (approvalStatus === "not_required" || approvalStatus === "approved") && approvalValid && aggregateValid && flagsValid && confidentialityValid && scheduleValid &&
    source.formulaInjectionProtectionRequired === (source.format === "csv" || source.format === "xlsx") &&
    source.macrosAndActiveContentForbidden === (source.format === "xlsx" || source.format === "pdf") &&
    (source.visibility === "tenant_private" || source.visibility === "platform_aggregate_only") &&
    Number.isSafeInteger(source.minimumCohortSize) && (source.minimumCohortSize as number) >= 1 &&
    typeof context.reportActive === "boolean" && context.reportActive === true &&
    typeof context.requesterActive === "boolean" && context.requesterActive === true &&
    typeof context.permissionGranted === "boolean" && context.permissionGranted === true &&
    source.tenantId === context.tenantId && source.requesterSubjectId === context.requesterSubjectId &&
    source.reportId === context.reportId && source.reportVersion === context.reportVersion &&
    recipients.length === currentRecipients.length && recipients.every((reference, index) => reference === currentRecipients[index]);
  return Object.freeze({
    allowed: valid,
    reason: valid ? "current_authorization_valid" as const : "authorization_or_snapshot_changed" as const,
    mustRejectWithoutFallback: !valid,
    evaluatedAt: now.toISOString()
  });
}


/**
 * Validates metadata for an already-written private export artifact.
 * This does not upload bytes, verify a digest against storage, or grant download access.
 */
export function createSecureExportArtifactMetadata(input: unknown, trustedContext: unknown, now = new Date()) {
  const context = strictRecord(trustedContext,
    ["tenantId", "jobId", "format", "maxBytes", "maxRows", "retentionExpiresAt", "encryptionKeyReference"],
    ["tenantId", "jobId", "format", "maxBytes", "maxRows", "retentionExpiresAt", "encryptionKeyReference"],
    "Trusted export artifact context");
  const source = strictRecord(input,
    ["tenantId", "jobId", "storageReference", "format", "contentSha256", "byteCount", "rowCount", "createdAt", "expiresAt", "encryptionKeyReference", "encrypted", "visibility"],
    ["tenantId", "jobId", "storageReference", "format", "contentSha256", "byteCount", "rowCount", "createdAt", "expiresAt", "encryptionKeyReference", "encrypted", "visibility"],
    "Export artifact metadata");
  const tenantId = identifier(context.tenantId, "tenantId");
  const jobId = identifier(context.jobId, "jobId");
  const format = context.format;
  if (source.tenantId !== tenantId || source.jobId !== jobId) fail("Export artifact is outside the trusted tenant/job scope.");
  if (typeof format !== "string" || !FORMATS.has(format) || source.format !== format) fail("Export artifact format does not match the authorized export plan.");
  const maxBytes = positiveInteger(context.maxBytes, "maxBytes", 1024, 100 * 1024 * 1024);
  const maxRows = positiveInteger(context.maxRows, "maxRows", 1, 10000);
  const byteCount = positiveInteger(source.byteCount, "byteCount", 1, maxBytes);
  const rowCount = positiveInteger(source.rowCount, "rowCount", 0, maxRows);
  const storageReference = boundedString(source.storageReference, "storageReference", 12, 128);
  if (!OPAQUE_REFERENCE.test(storageReference)) fail("Export artifact storage reference must be opaque.");
  const encryptionKeyReference = boundedString(source.encryptionKeyReference, "encryptionKeyReference", 12, 128);
  const trustedEncryptionKeyReference = boundedString(context.encryptionKeyReference, "trusted encryption key reference", 12, 128);
  if (!OPAQUE_REFERENCE.test(encryptionKeyReference) || encryptionKeyReference !== trustedEncryptionKeyReference) fail("Export artifact encryption key reference does not match the trusted execution context.");
  if (source.encrypted !== true || source.visibility !== "private") fail("Export artifacts must be encrypted and private.");
  if (typeof source.contentSha256 !== "string" || !/^[a-f0-9]{64}$/.test(source.contentSha256)) fail("Export artifact content digest must be a lowercase SHA-256 value.");
  const createdAt = canonicalInstant(source.createdAt, "createdAt", now);
  const expiresAt = canonicalInstant(source.expiresAt, "expiresAt", now, true);
  const retentionExpiresAt = canonicalInstant(context.retentionExpiresAt, "retentionExpiresAt", now, true);
  if (Date.parse(createdAt) > now.getTime() + 300000 || Date.parse(expiresAt) <= Date.parse(createdAt) ||
      Date.parse(expiresAt) > Date.parse(retentionExpiresAt)) fail("Export artifact timestamps exceed the authorized retention window.");
  return Object.freeze({
    schemaVersion: 1 as const,
    tenantId,
    jobId,
    storageReference,
    format,
    contentSha256: source.contentSha256,
    byteCount,
    rowCount,
    createdAt,
    expiresAt,
    encryptionKeyReference,
    encrypted: true as const,
    visibility: "private" as const,
    publicUrlForbidden: true as const
  });
}
