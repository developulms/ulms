const FORMATS = new Set(["csv", "xlsx", "pdf"]);
const FREQUENCIES = new Set(["daily", "weekly", "monthly"]);
const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/;
const OPAQUE_REFERENCE = /^ref_[A-Za-z0-9_-]{8,120}$/;
const IDEMPOTENCY = /^[A-Za-z0-9][A-Za-z0-9._:-]{15,127}$/;
const CONTROL = /[\u0000-\u001f\u007f]/;

function fail(message: string): never { throw new TypeError(message); }
function strictRecord(value: unknown, allowed: readonly string[], required: readonly string[], field: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(field + " must be a plain object.");
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) fail(field + " must be a plain object.");
  const keys = Reflect.ownKeys(value);
  if (keys.some(key => typeof key !== "string" || !allowed.includes(key))) fail(field + " contains unsupported properties.");
  for (const key of keys as string[]) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || descriptor.enumerable !== true || !("value" in descriptor)) fail(field + " must contain only enumerable data properties.");
  }
  for (const key of required) if (!Object.prototype.hasOwnProperty.call(value, key)) fail(field + " is missing " + key + ".");
  return value as Record<string, unknown>;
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
function referenceArray(value: unknown, field: string, min: number, max: number): string[] {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype || value.length < min || value.length > max) fail(field + " must be a bounded ordinary array.");
  const keys = Reflect.ownKeys(value);
  if (keys.length !== value.length + 1 || !keys.includes("length")) fail(field + " must be dense and contain no extra properties.");
  const result: string[] = [];
  for (let index = 0; index < value.length; index++) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (!descriptor || descriptor.enumerable !== true || !("value" in descriptor)) fail(field + " cannot contain holes or accessors.");
    const item = descriptor.value;
    if (typeof item !== "string" || !OPAQUE_REFERENCE.test(item)) fail(field + " contains an invalid opaque reference.");
    result.push(item);
  }
  if (new Set(result).size !== result.length) fail(field + " must not contain duplicates.");
  return result;
}
function canonicalInstant(value: unknown, field: string, now: Date): string {
  if (typeof value !== "string") fail(field + " must be a canonical UTC timestamp.");
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed) || new Date(parsed).toISOString() !== value || parsed <= now.getTime()) fail(field + " must be a future canonical UTC timestamp.");
  return value;
}
function trustedContext(value: unknown) {
  const source = strictRecord(value,
    ["tenantId", "subjectId", "permittedReportIds", "grantedPermissions", "allowedFormats", "allowedRecipientReferences", "maxRows", "maxBytes", "maxRecipients", "maxRetentionDays", "schedulingEnabled", "maxScheduleDays", "approval"],
    ["tenantId", "subjectId", "permittedReportIds", "grantedPermissions", "allowedFormats", "allowedRecipientReferences", "maxRows", "maxBytes", "maxRecipients", "maxRetentionDays", "schedulingEnabled", "maxScheduleDays"],
    "Trusted export context");
  const tenantId = identifier(source.tenantId, "tenantId");
  const subjectId = identifier(source.subjectId, "subjectId");
  const permittedReportIds = Array.isArray(source.permittedReportIds) ? source.permittedReportIds.map((x, i) => identifier(x, "permittedReportIds[" + i + "]")) : fail("Trusted report permissions must be an array.");
  const grantedPermissions = Array.isArray(source.grantedPermissions) ? source.grantedPermissions : fail("Trusted report permissions must be an array.");
  if (grantedPermissions.length < 1 || grantedPermissions.length > 100 || grantedPermissions.some(x => typeof x !== "string" || !/^[a-z][a-z0-9]*(?:[._:-][a-z0-9]+){0,7}$/.test(x)) || new Set(grantedPermissions).size !== grantedPermissions.length) fail("Trusted report permissions are invalid.");
  const allowedFormats = Array.isArray(source.allowedFormats) ? source.allowedFormats : fail("Trusted export formats must be an array.");
  if (!allowedFormats.length || allowedFormats.length > 3 || allowedFormats.some(x => typeof x !== "string" || !FORMATS.has(x)) || new Set(allowedFormats).size !== allowedFormats.length) fail("Trusted export formats are invalid.");
  const allowedRecipientReferences = referenceArray(source.allowedRecipientReferences, "trusted recipients", 1, 100);
  return {
    tenantId, subjectId, permittedReportIds, grantedPermissions: grantedPermissions as string[], allowedFormats: allowedFormats as string[], allowedRecipientReferences,
    maxRows: positiveInteger(source.maxRows, "maxRows", 1, 10000),
    maxBytes: positiveInteger(source.maxBytes, "maxBytes", 1024, 100 * 1024 * 1024),
    maxRecipients: positiveInteger(source.maxRecipients, "maxRecipients", 1, 20),
    maxRetentionDays: positiveInteger(source.maxRetentionDays, "maxRetentionDays", 1, 90),
    schedulingEnabled: source.schedulingEnabled === true,
    maxScheduleDays: positiveInteger(source.maxScheduleDays, "maxScheduleDays", 1, 366),
    approval: source.approval
  };
}
function reportSnapshot(value: unknown) {
  const source = strictRecord(value, ["tenantId", "reportId", "version", "lifecycle", "maxRows", "visibility", "minimumCohortSize", "columns", "requiredPermissions"],
    ["tenantId", "reportId", "version", "lifecycle", "maxRows", "visibility", "minimumCohortSize", "columns", "requiredPermissions"], "Report definition snapshot");
  const tenantId = identifier(source.tenantId, "report tenantId");
  const reportId = identifier(source.reportId, "reportId");
  const version = boundedString(source.version, "report version", 5, 32);
  if (!/^(0|[1-9]\\d*)\\.(0|[1-9]\\d*)\\.(0|[1-9]\\d*)$/.test(version)) fail("Report version must use semantic versioning.");
  if (source.lifecycle !== "active") fail("Only an active report definition can be exported.");
  const maxRows = positiveInteger(source.maxRows, "report maxRows", 1, 10000);
  if (!["tenant_private", "platform_aggregate_only"].includes(String(source.visibility))) fail("Report visibility is invalid.");
  const minimumCohortSize = positiveInteger(source.minimumCohortSize, "minimumCohortSize", 1, 100000);
  if (!Array.isArray(source.columns) || source.columns.length < 1 || source.columns.length > 40) fail("Report columns are invalid.");
  const classifications = source.columns.map((column, index) => {
    const item = strictRecord(column, ["classification"], ["classification"], "Report column " + index);
    if (!["public", "internal", "confidential"].includes(String(item.classification))) fail("Report column classification is invalid.");
    return item.classification as string;
  });
  if (!Array.isArray(source.requiredPermissions) || source.requiredPermissions.length < 1 || source.requiredPermissions.length > 20 ||
      source.requiredPermissions.some(x => typeof x !== "string" || !/^[a-z][a-z0-9]*(?:[._:-][a-z0-9]+){0,7}$/.test(x)) ||
      new Set(source.requiredPermissions).size !== source.requiredPermissions.length) fail("Report permission requirements are invalid.");
  return { tenantId, reportId, version, maxRows, visibility: source.visibility as string, minimumCohortSize, classifications, requiredPermissions: source.requiredPermissions as string[] };
}
function validateSchedule(value: unknown, now: Date, maxDays: number) {
  if (value === undefined || value === null) return null;
  const source = strictRecord(value, ["frequency", "timeUtc", "startsAt", "endsAt"], ["frequency", "timeUtc", "startsAt", "endsAt"], "Schedule");
  if (typeof source.frequency !== "string" || !FREQUENCIES.has(source.frequency)) fail("Schedule frequency is unsupported.");
  if (typeof source.timeUtc !== "string" || !/^([01]\\d|2[0-3]):[0-5]\\d$/.test(source.timeUtc)) fail("Schedule time must use UTC HH:mm.");
  const startsAt = canonicalInstant(source.startsAt, "schedule startsAt", now);
  const endsAt = canonicalInstant(source.endsAt, "schedule endsAt", now);
  const span = Date.parse(endsAt) - Date.parse(startsAt);
  if (span < 0 || span > maxDays * 86400000) fail("Schedule duration exceeds the permitted window.");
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
  if (purpose.length < 10) fail("Export purpose must contain at least ten characters.");
  const recipients = referenceArray(request.recipientReferences, "recipientReferences", 1, context.maxRecipients);
  if (recipients.some(reference => !context.allowedRecipientReferences.includes(reference))) fail("One or more recipients are outside the trusted recipient policy.");
  const retentionDays = positiveInteger(request.retentionDays, "retentionDays", 1, context.maxRetentionDays);
  const idempotencyKey = boundedString(request.idempotencyKey, "idempotencyKey", 16, 128);
  if (!IDEMPOTENCY.test(idempotencyKey)) fail("Idempotency key is invalid.");
  const schedule = validateSchedule(request.schedule, now, context.maxScheduleDays);
  if (schedule && !context.schedulingEnabled) fail("Scheduled exports are not enabled for this requester.");
  const requiresApproval = report.classifications.includes("confidential") || report.visibility === "platform_aggregate_only";
  const approvalInput = context.approval;
  let approvalStatus: "not_required" | "pending" | "approved" = "not_required";
  if (requiresApproval) {
    approvalStatus = "pending";
    if (approvalInput !== undefined && approvalInput !== null) {
      const approval = strictRecord(approvalInput,
        ["status", "tenantId", "reportId", "reportVersion", "requesterSubjectId", "approverSubjectId", "approvalReference", "expiresAt"],
        ["status", "tenantId", "reportId", "reportVersion", "requesterSubjectId", "approverSubjectId", "approvalReference", "expiresAt"], "Trusted export approval");
      if (approval.status === "approved" && approval.tenantId === context.tenantId && approval.reportId === report.reportId &&
          approval.reportVersion === report.version && approval.requesterSubjectId === context.subjectId &&
          typeof approval.approverSubjectId === "string" && approval.approverSubjectId !== context.subjectId &&
          typeof approval.approvalReference === "string" && OPAQUE_REFERENCE.test(approval.approvalReference) &&
          typeof approval.expiresAt === "string" && Date.parse(approval.expiresAt) > now.getTime()) approvalStatus = "approved";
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
    approvalStatus,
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

/** Re-evaluates the request against current execution-time tenant/report/permission state. */
export function evaluateSecureExportExecution(plan: unknown, trustedExecutionContext: unknown, now = new Date()) {
  const source = strictRecord(plan,
    ["schemaVersion", "tenantId", "requesterSubjectId", "reportId", "reportVersion", "format", "purpose", "recipientReferences", "retentionDays", "idempotencyKey", "schedule", "rowLimit", "byteLimit", "approvalStatus"],
    ["schemaVersion", "tenantId", "requesterSubjectId", "reportId", "reportVersion", "format", "purpose", "recipientReferences", "retentionDays", "idempotencyKey", "schedule", "rowLimit", "byteLimit", "approvalStatus"], "Export plan");
  const context = strictRecord(trustedExecutionContext,
    ["tenantId", "requesterSubjectId", "reportId", "reportVersion", "reportActive", "requesterActive", "permissionGranted", "recipientReferences", "approvalStillValid"],
    ["tenantId", "requesterSubjectId", "reportId", "reportVersion", "reportActive", "requesterActive", "permissionGranted", "recipientReferences", "approvalStillValid"], "Trusted execution context");
  const approvalValid = source.approvalStatus === "not_required" || (source.approvalStatus === "approved" && context.approvalStillValid === true);
  const valid = source.schemaVersion === 1 && ["not_required", "approved"].includes(String(source.approvalStatus)) && approvalValid && source.tenantId === context.tenantId &&
    source.requesterSubjectId === context.requesterSubjectId &&
    source.reportId === context.reportId &&
    source.reportVersion === context.reportVersion &&
    context.reportActive === true && context.requesterActive === true &&
    context.permissionGranted === true &&
    Array.isArray(source.recipientReferences) && Array.isArray(context.recipientReferences) &&
    source.recipientReferences.length === context.recipientReferences.length &&
    source.recipientReferences.every((reference, index) => reference === context.recipientReferences[index]) &&
    true;
  return Object.freeze({
    allowed: valid,
    reason: valid ? "current_authorization_valid" as const : "authorization_or_snapshot_changed" as const,
    mustRejectWithoutFallback: !valid,
    evaluatedAt: now.toISOString()
  });
}
