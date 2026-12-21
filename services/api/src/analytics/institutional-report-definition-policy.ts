const IDENTIFIER = /^[a-z][a-z0-9]*(?:[._-][a-z0-9]+){0,7}$/;
const FIELD = /^[a-zA-Z][a-zA-Z0-9_]*(?:\\.[a-zA-Z][a-zA-Z0-9_]*){0,3}$/;
const LIFECYCLE = new Set(["draft", "active", "retired"]);
const VISIBILITY = new Set(["tenant_private", "platform_aggregate_only"]);
const COLUMN_TYPES = new Set(["string", "number", "boolean", "date", "enum"]);
const SENSITIVE_FIELD = /(?:^|[._])(email|phone|mobile|address|street|birth|dob|name|password|token|credential|nationalid|passport|studentid|staffid|accountnumber)(?:$|[._])/i;

function plain(value: unknown): value is Record<string, any> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}
function boundedText(value: unknown, max: number): value is string {
  return typeof value === "string" && value.trim().length > 0 &&
    value.trim().length <= max && !/[\\u0000-\\u001f\\u007f]/.test(value);
}
function safeField(value: unknown): value is string {
  return boundedText(value, 160) && FIELD.test(value) && !SENSITIVE_FIELD.test(value);
}

/**
 * Validates a governed institutional report definition.
 * This is metadata policy only: it does not execute queries, grant access,
 * materialize data, schedule delivery, or replace record-level authorization.
 */
export function createInstitutionalReportDefinition(input: unknown) {
  if (!plain(input)) throw new TypeError("Report definition must be a plain object.");
  const allowed = new Set([
    "reportId", "version", "title", "description", "domain", "sourceRef",
    "requiredPermissions", "columns", "dimensions", "defaultWindowDays",
    "maxWindowDays", "maxRows", "visibility", "minimumCohortSize", "lifecycle"
  ]);
  if (Object.keys(input).some(key => !allowed.has(key))) {
    throw new TypeError("Report definition contains unsupported fields.");
  }
  if (!boundedText(input.reportId, 80) || !IDENTIFIER.test(input.reportId)) {
    throw new TypeError("Report ID is invalid.");
  }
  if (!boundedText(input.version, 32) || !/^(0|[1-9]\\d*)\\.(0|[1-9]\\d*)\\.(0|[1-9]\\d*)$/.test(input.version)) {
    throw new TypeError("Report version must use semantic versioning.");
  }
  if (!boundedText(input.title, 120) || !boundedText(input.description, 1000) ||
      !boundedText(input.domain, 64) || !IDENTIFIER.test(input.domain)) {
    throw new TypeError("Report title, description and domain are required and bounded.");
  }
  if (!boundedText(input.sourceRef, 200) ||
      !/^[A-Za-z0-9][A-Za-z0-9._:/#-]*$/.test(input.sourceRef) ||
      /^[a-z][a-z0-9+.-]*:\\/\\//i.test(input.sourceRef)) {
    throw new TypeError("Report source reference is invalid.");
  }
  if (!Array.isArray(input.requiredPermissions) || input.requiredPermissions.length < 1 ||
      input.requiredPermissions.length > 20 ||
      input.requiredPermissions.some((permission: unknown) => !boundedText(permission, 128) ||
        !/^[a-z][a-z0-9]*(?:[._:-][a-z0-9]+){0,7}$/.test(permission)) ||
      new Set(input.requiredPermissions).size !== input.requiredPermissions.length) {
    throw new TypeError("One to twenty unique permission identifiers are required.");
  }
  if (!Array.isArray(input.columns) || input.columns.length < 1 || input.columns.length > 40) {
    throw new TypeError("Reports require between one and forty columns.");
  }
  const columnIds = new Set<string>();
  const normalizedColumns = input.columns.map((column: unknown) => {
    if (!plain(column) || Object.keys(column).some(key => !["columnId", "label", "field", "type", "classification"].includes(key))) {
      throw new TypeError("Report column is invalid.");
    }
    if (!boundedText(column.columnId, 48) || !IDENTIFIER.test(column.columnId) ||
        columnIds.has(column.columnId) || !boundedText(column.label, 100) ||
        !safeField(column.field) || !COLUMN_TYPES.has(column.type) ||
        !["public", "internal", "confidential"].includes(column.classification)) {
      throw new TypeError("Report column identifier, field, type or classification is invalid.");
    }
    columnIds.add(column.columnId);
    return Object.freeze({
      columnId: column.columnId,
      label: column.label.trim(),
      field: column.field,
      type: column.type,
      classification: column.classification
    });
  });
  if (!Array.isArray(input.dimensions) || input.dimensions.length > 12 ||
      input.dimensions.some((field: unknown) => !safeField(field)) ||
      new Set(input.dimensions).size !== input.dimensions.length) {
    throw new TypeError("Report dimensions must be unique, bounded, non-sensitive field references.");
  }
  if (!Number.isSafeInteger(input.defaultWindowDays) || input.defaultWindowDays < 1 ||
      !Number.isSafeInteger(input.maxWindowDays) || input.maxWindowDays < input.defaultWindowDays ||
      input.maxWindowDays > 3660) {
    throw new TypeError("Report query windows must be bounded and ordered.");
  }
  if (!Number.isSafeInteger(input.maxRows) || input.maxRows < 1 || input.maxRows > 10000) {
    throw new TypeError("Report row limit must be between 1 and 10000.");
  }
  if (!VISIBILITY.has(input.visibility)) throw new TypeError("Report visibility is invalid.");
  if (!Number.isSafeInteger(input.minimumCohortSize) || input.minimumCohortSize < 1 ||
      input.minimumCohortSize > 100000) {
    throw new TypeError("Minimum cohort size is invalid.");
  }
  if (input.visibility === "platform_aggregate_only" && input.minimumCohortSize < 10) {
    throw new TypeError("Platform aggregate reports require a minimum cohort size of at least 10.");
  }
  if (!LIFECYCLE.has(input.lifecycle)) throw new TypeError("Report lifecycle is invalid.");
  if (input.visibility === "platform_aggregate_only" &&
      normalizedColumns.some((column: any) => column.classification === "confidential")) {
    throw new TypeError("Platform aggregate reports cannot expose confidential columns.");
  }
  return Object.freeze({
    schemaVersion: 1,
    reportId: input.reportId,
    version: input.version,
    title: input.title.trim(),
    description: input.description.trim(),
    domain: input.domain,
    sourceRef: input.sourceRef,
    requiredPermissions: Object.freeze([...input.requiredPermissions]),
    columns: Object.freeze(normalizedColumns),
    dimensions: Object.freeze([...input.dimensions]),
    defaultWindowDays: input.defaultWindowDays,
    maxWindowDays: input.maxWindowDays,
    maxRows: input.maxRows,
    visibility: input.visibility,
    minimumCohortSize: input.minimumCohortSize,
    lifecycle: input.lifecycle
  });
}
