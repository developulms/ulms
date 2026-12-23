const STATUSES = new Set(["DRAFT", "SCHEDULED", "PUBLISHED", "WITHDRAWN"]);
const AUDIENCE_KINDS = new Set(["TENANT", "ROLE", "COHORT", "USER"]);
const VISIBILITIES = new Set(["INTERNAL", "PUBLIC"]);

function dataRecord(value, field, allowedKeys) {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new TypeError(field + " must be a plain data object.");
  }
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) {
    throw new TypeError(field + " must not inherit from another object.");
  }
  for (const key of Reflect.ownKeys(value)) {
    if (typeof key !== "string" || !allowedKeys.has(key)) {
      throw new TypeError(field + " contains an unsupported property.");
    }
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !descriptor.enumerable || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError(field + " properties must be enumerable data properties.");
    }
  }
  return value;
}

function dataArray(value, field, maxLength = 100) {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype) {
    throw new TypeError(field + " must be an ordinary array.");
  }
  if (value.length > maxLength) {
    throw new RangeError(field + " cannot exceed " + maxLength + " entries.");
  }
  const keys = Reflect.ownKeys(value);
  if (keys.length !== value.length + 1 || keys.some((key) =>
    key !== "length" && (typeof key !== "string" || !/^(0|[1-9]\d*)$/.test(key) || Number(key) >= value.length)
  )) {
    throw new TypeError(field + " must not contain custom or sparse properties.");
  }
  const items = [];
  for (let index = 0; index < value.length; index += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (!descriptor || !descriptor.enumerable || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError(field + " must contain dense data elements.");
    }
    items.push(descriptor.value);
  }
  return items;
}

function requiredText(value, field, max = 200) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max) {
    throw new TypeError(field + " must be a non-empty string of at most " + max + " characters.");
  }
  return value.trim();
}

function timestamp(value, field) {
  if (typeof value !== "string" ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(value) ||
      !Number.isFinite(Date.parse(value))) {
    throw new TypeError(field + " must be an ISO-8601 timestamp with an explicit UTC offset.");
  }
  return new Date(value).toISOString();
}

function audience(value, tenantId) {
  const entries = dataArray(value, "Announcement audience", 100);
  if (entries.length === 0) {
    throw new TypeError("Announcement audience must contain at least one explicit scope.");
  }
  const seen = new Set();
  return Object.freeze(entries.map((item) => {
    dataRecord(item, "Announcement audience scope", new Set(["kind", "tenantId", "targetId"]));
    if (!AUDIENCE_KINDS.has(item.kind)) {
      throw new TypeError("Announcement audience scope is invalid.");
    }
    const scopeTenant = requiredText(item.tenantId, "audience tenantId");
    if (scopeTenant !== tenantId) throw new Error("Announcement audience cannot cross tenant boundaries.");
    const targetId = item.kind === "TENANT" ? tenantId : requiredText(item.targetId, "audience targetId");
    if (item.kind === "TENANT" && item.targetId !== undefined && item.targetId !== tenantId) {
      throw new Error("Tenant-wide audience target must match its tenant.");
    }
    const key = item.kind + ":" + targetId;
    if (seen.has(key)) throw new Error("Duplicate announcement audience scope.");
    seen.add(key);
    return Object.freeze({ kind: item.kind, tenantId, ...(item.kind === "TENANT" ? {} : { targetId }) });
  }));
}

/** Validate and normalize a tenant-scoped announcement command before API submission. */
export function validateAnnouncementCommand(value, context = {}) {
  dataRecord(value, "Announcement command", new Set([
    "title", "body", "audience", "visibility", "state", "publishAt", "idempotencyKey", "expectedVersion"
  ]));
  dataRecord(context, "Trusted announcement context", new Set(["tenantId", "actorId"]));
  const tenantId = requiredText(context.tenantId, "trusted tenantId");
  const actorId = requiredText(context.actorId, "trusted actorId");
  const title = requiredText(value.title, "title", 180);
  const body = requiredText(value.body, "body", 20000);
  const visibility = value.visibility ?? "INTERNAL";
  if (!VISIBILITIES.has(visibility)) throw new TypeError("Announcement visibility is invalid.");
  const state = value.state ?? "DRAFT";
  if (!STATUSES.has(state)) throw new TypeError("Announcement state is invalid.");
  const scopes = audience(value.audience, tenantId);
  if (visibility === "PUBLIC" && scopes.some((scope) => scope.kind !== "TENANT")) {
    throw new Error("Public announcements must use tenant-wide audience scope.");
  }
  const publishAt = value.publishAt == null ? null : timestamp(value.publishAt, "publishAt");
  if (state === "SCHEDULED" && !publishAt) {
    throw new Error("Scheduled announcements require publishAt.");
  }
  if (state !== "SCHEDULED" && publishAt !== null) {
    throw new Error("publishAt is only valid for scheduled announcements.");
  }
  if (state === "PUBLISHED" || state === "WITHDRAWN") {
    throw new Error("New announcement commands cannot directly create terminal lifecycle states.");
  }
  const expectedVersion = value.expectedVersion;
  if (expectedVersion !== undefined &&
      (!Number.isSafeInteger(expectedVersion) || expectedVersion < 0)) {
    throw new TypeError("expectedVersion must be a nonnegative safe integer.");
  }
  const idempotencyKey = requiredText(value.idempotencyKey, "idempotencyKey", 128);
  return Object.freeze({
    tenantId, actorId, title, body, visibility, state, audience: scopes, publishAt,
    idempotencyKey,
    ...(expectedVersion === undefined ? {} : { expectedVersion })
  });
}

/** Validate a server-returned announcement before rendering or accepting a transition. */
export function validateAnnouncementRecord(value, expected = {}) {
  dataRecord(value, "Announcement response", new Set([
    "id", "tenantId", "version", "state", "createdAt", "updatedAt", "createdBy",
    "title", "body", "audience", "publishedAt", "withdrawnAt"
  ]));
  dataRecord(expected, "Expected announcement identity", new Set(["id", "tenantId"]));
  const id = requiredText(value.id, "announcement id");
  const tenantId = requiredText(value.tenantId, "announcement tenantId");
  if (expected.tenantId !== undefined && tenantId !== expected.tenantId) {
    throw new Error("Announcement response belongs to a different tenant.");
  }
  if (expected.id !== undefined && id !== expected.id) {
    throw new Error("Announcement response does not match the requested record.");
  }
  const version = value.version;
  if (!Number.isSafeInteger(version) || version < 1) throw new TypeError("Announcement version is invalid.");
  const state = value.state;
  if (!STATUSES.has(state)) throw new TypeError("Announcement state is invalid.");
  const createdAt = timestamp(value.createdAt, "createdAt");
  const updatedAt = timestamp(value.updatedAt, "updatedAt");
  if (Date.parse(updatedAt) < Date.parse(createdAt)) throw new Error("Announcement timestamps are out of order.");
  const createdBy = requiredText(value.createdBy, "createdBy");
  const title = requiredText(value.title, "title", 180);
  const body = requiredText(value.body, "body", 20000);
  const scopes = audience(value.audience, tenantId);
  const publishedAt = value.publishedAt == null ? null : timestamp(value.publishedAt, "publishedAt");
  const withdrawnAt = value.withdrawnAt == null ? null : timestamp(value.withdrawnAt, "withdrawnAt");
  if (state === "PUBLISHED" && !publishedAt) throw new Error("Published announcement requires publishedAt.");
  if (state === "WITHDRAWN" && !withdrawnAt) throw new Error("Withdrawn announcement requires withdrawnAt.");
  return Object.freeze({ id, tenantId, version, state, createdAt, updatedAt, createdBy, title, body,
    audience: scopes, publishedAt, withdrawnAt });
}
