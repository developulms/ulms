import { types as utilTypes } from "node:util";
import { BadRequestException, ForbiddenException } from "@nestjs/common";

const RESOURCE_TYPES = new Set(["course", "course_offering", "learning_resource", "announcement", "library_resource", "report"]);
const CLASSIFICATIONS = new Set(["public", "tenant", "internal"]);
const SORTS = new Set(["relevance", "updated_desc"]);
const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/;
const PERMISSION_REFERENCE = /^perm_[A-Za-z0-9_-]{1,80}$/;
const CONTROL = /[\u0000-\u001f\u007f]/;

function bad(message: string): never { throw new BadRequestException(message); }
function forbidden(message: string): never { throw new ForbiddenException(message); }

function strictRecord(value: unknown, allowed: readonly string[], required: readonly string[], field: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value) || utilTypes.isProxy(value)) bad(field + " must be a plain object.");
  try {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) bad(field + " must be a plain object.");
    const snapshot: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    const keys = Reflect.ownKeys(value);
    if (keys.some(key => typeof key !== "string" || !allowed.includes(key))) bad(field + " contains unsupported properties.");
    for (const key of keys as string[]) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || descriptor.enumerable !== true || !("value" in descriptor)) bad(field + " must contain only enumerable data properties.");
      snapshot[key] = descriptor.value;
    }
    for (const key of required) if (!Object.prototype.hasOwnProperty.call(snapshot, key)) bad(field + " is missing " + key + ".");
    return snapshot;
  } catch (error) {
    if (error instanceof BadRequestException || error instanceof ForbiddenException) throw error;
    bad(field + " could not be safely inspected.");
  }
}

function strictStringArray(value: unknown, field: string, min: number, max: number, pattern: RegExp): string[] {
  if (!Array.isArray(value) || utilTypes.isProxy(value) || Object.getPrototypeOf(value) !== Array.prototype || value.length < min || value.length > max) bad(field + " must be a bounded ordinary array.");
  const keys = Reflect.ownKeys(value);
  if (keys.length !== value.length + 1 || !keys.includes("length")) bad(field + " must be dense and contain no extra properties.");
  const result: string[] = [];
  for (let index = 0; index < value.length; index++) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (!descriptor || descriptor.enumerable !== true || !("value" in descriptor)) bad(field + " cannot contain holes or accessor properties.");
    const item = descriptor.value;
    if (typeof item !== "string" || !pattern.test(item)) bad(field + " contains an invalid value.");
    result.push(item);
  }
  if (new Set(result).size !== result.length) bad(field + " must not contain duplicates.");
  return result;
}

function identifier(value: unknown, field: string): string {
  if (typeof value !== "string" || !IDENTIFIER.test(value)) bad(field + " is invalid.");
  return value;
}
function boundedText(value: unknown, field: string, max: number, min = 1): string {
  if (typeof value !== "string" || value.trim().length < min || value.trim().length > max || CONTROL.test(value)) bad(field + " must be bounded plain text.");
  return value.trim();
}
function positiveInteger(value: unknown, field: string, min: number, max: number): number {
  if (!Number.isSafeInteger(value) || (value as number) < min || (value as number) > max) bad(field + " is outside its permitted range.");
  return value as number;
}
function canonicalInstant(value: unknown, field: string, now: Date): string {
  if (typeof value !== "string") bad(field + " must be a canonical UTC timestamp.");
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed) || new Date(parsed).toISOString() !== value || parsed > now.getTime() + 300000) bad(field + " must be a valid, non-future UTC timestamp.");
  return value;
}
function trustedContext(value: unknown, requireSubject: boolean) {
  const required = requireSubject ? ["tenantId", "subjectId", "allowedResourceTypes", "allowedClassifications"] : ["tenantId", "allowedResourceTypes", "allowedClassifications"];
  const allowed = requireSubject ? required : required;
  const source = strictRecord(value, allowed, required, "Trusted search context");
  const tenantId = identifier(source.tenantId, "tenantId");
  const subjectId = requireSubject ? identifier(source.subjectId, "subjectId") : null;
  const allowedResourceTypes = strictStringArray(source.allowedResourceTypes, "trusted resource types", 1, 8, /^[a-z][a-z_]{1,39}$/);
  if (allowedResourceTypes.some(type => !RESOURCE_TYPES.has(type))) forbidden("Trusted context contains an unsupported search resource type.");
  const allowedClassifications = strictStringArray(source.allowedClassifications, "trusted classifications", 1, 3, /^[a-z_]{1,24}$/);
  if (allowedClassifications.some(value => !CLASSIFICATIONS.has(value))) forbidden("Trusted context contains an unsupported data classification.");
  return { tenantId, subjectId, allowedResourceTypes, allowedClassifications };
}

/**
 * Builds a bounded literal search plan from trusted IAM/tenant context.
 * It never authorizes a record; source hydration must re-evaluate IAM-004.
 */
export function buildCrossDomainSearchPlan(input: unknown, trustedSearchContext: unknown, now = new Date()) {
  const context = trustedContext(trustedSearchContext, true);
  const source = strictRecord(input,
    ["query", "resourceTypes", "page", "pageSize", "sort", "filters"],
    ["query"], "Search request");
  const queryText = boundedText(source.query, "query", 200).replace(/\s+/g, " ");
  if (queryText.length < 2) bad("Search query must contain at least two characters.");

  const resourceTypes = source.resourceTypes === undefined
    ? [...context.allowedResourceTypes]
    : strictStringArray(source.resourceTypes, "resourceTypes", 1, 8, /^[a-z][a-z_]{1,39}$/);
  if (resourceTypes.some(type => !RESOURCE_TYPES.has(type) || !context.allowedResourceTypes.includes(type))) {
    forbidden("Requested resource types exceed the trusted authorization context.");
  }

  const page = source.page === undefined ? 1 : positiveInteger(source.page, "page", 1, 100);
  const pageSize = source.pageSize === undefined ? 20 : positiveInteger(source.pageSize, "pageSize", 1, 50);
  const offset = (page - 1) * pageSize;
  if (offset > 4000) bad("Search offset exceeds the bounded result window.");

  const sort = source.sort === undefined ? "relevance" : source.sort;
  if (typeof sort !== "string" || !SORTS.has(sort)) bad("Search sort is unsupported.");

  const filterInput = source.filters === undefined ? {} : source.filters;
  const filters = strictRecord(filterInput,
    ["academicTermId", "courseOfferingId", "updatedAfter", "updatedBefore"],
    [], "Search filters");
  const normalizedFilters: Record<string, string> = {};
  if (filters.academicTermId !== undefined) normalizedFilters.academicTermId = identifier(filters.academicTermId, "academicTermId");
  if (filters.courseOfferingId !== undefined) normalizedFilters.courseOfferingId = identifier(filters.courseOfferingId, "courseOfferingId");
  if (filters.updatedAfter !== undefined) normalizedFilters.updatedAfter = canonicalInstant(filters.updatedAfter, "updatedAfter", now);
  if (filters.updatedBefore !== undefined) normalizedFilters.updatedBefore = canonicalInstant(filters.updatedBefore, "updatedBefore", now);
  if (normalizedFilters.updatedAfter && normalizedFilters.updatedBefore &&
      Date.parse(normalizedFilters.updatedAfter) > Date.parse(normalizedFilters.updatedBefore)) bad("Search date filters are reversed.");
  if (normalizedFilters.updatedAfter && normalizedFilters.updatedBefore &&
      Date.parse(normalizedFilters.updatedBefore) - Date.parse(normalizedFilters.updatedAfter) > 366 * 86400000) bad("Search date range exceeds 366 days.");

  return Object.freeze({
    tenantId: context.tenantId,
    subjectId: context.subjectId,
    queryText,
    queryMode: "literal" as const,
    resourceTypes: Object.freeze(resourceTypes),
    allowedClassifications: Object.freeze([...context.allowedClassifications]),
    filters: Object.freeze(normalizedFilters),
    page,
    pageSize,
    offset,
    sort,
    mustApplyTenantFilter: true as const,
    mustApplyAuthorizationBeforeRanking: true as const,
    mustReauthorizeAtHydration: true as const,
    allowUnfilteredFallback: false as const,
    exposeExactCounts: false as const
  });
}

/**
 * Creates a minimal tenant-bound index projection. This is not a source
 * authorization decision and never includes arbitrary source-record fields.
 */
export function createSearchIndexProjection(input: unknown, trustedPublisherContext: unknown, now = new Date()) {
  const context = trustedContext(trustedPublisherContext, false);
  const source = strictRecord(input,
    ["tenantId", "resourceType", "resourceId", "sourceVersion", "title", "summary", "keywords", "classification", "permissionReference", "updatedAt"],
    ["tenantId", "resourceType", "resourceId", "sourceVersion", "title", "classification", "permissionReference", "updatedAt"],
    "Search index projection");
  const tenantId = identifier(source.tenantId, "tenantId");
  if (tenantId !== context.tenantId) forbidden("Search index projection crossed the trusted tenant boundary.");
  const resourceType = typeof source.resourceType === "string" ? source.resourceType : "";
  if (!RESOURCE_TYPES.has(resourceType) || !context.allowedResourceTypes.includes(resourceType)) forbidden("Search index projection resource type is not registered for this publisher.");
  const classification = typeof source.classification === "string" ? source.classification : "";
  if (!CLASSIFICATIONS.has(classification) || !context.allowedClassifications.includes(classification)) forbidden("Search index projection classification is not permitted.");
  const permissionReference = source.permissionReference;
  if (typeof permissionReference !== "string" || !PERMISSION_REFERENCE.test(permissionReference)) bad("Opaque permission reference is invalid.");
  const title = boundedText(source.title, "title", 180);
  const summary = source.summary === undefined ? "" : boundedText(source.summary, "summary", 500, 0);
  const keywords = source.keywords === undefined ? [] : strictStringArray(source.keywords, "keywords", 0, 20, /^[^\u0000-\u001f\u007f]{1,64}$/);
  if (keywords.some(word => word.trim().length === 0 || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(word)) || new Set(keywords.map(word => word.toLocaleLowerCase("en-US"))).size !== keywords.length) bad("Keywords must be non-empty, non-personal and unique.");
  const sourceVersion = positiveInteger(source.sourceVersion, "sourceVersion", 1, Number.MAX_SAFE_INTEGER);
  const updatedAt = canonicalInstant(source.updatedAt, "updatedAt", now);
  return Object.freeze({
    tenantId: context.tenantId,
    resourceType,
    resourceId: identifier(source.resourceId, "resourceId"),
    sourceVersion,
    title,
    summary,
    keywords: Object.freeze(keywords.map(word => word.trim())),
    classification,
    permissionReference,
    updatedAt
  });
}

/** Older or duplicate source events cannot overwrite a newer index projection. */
export function decideSearchIndexEvent(currentVersion: unknown, incomingVersion: unknown, operation: unknown) {
  const incoming = positiveInteger(incomingVersion, "incomingVersion", 1, Number.MAX_SAFE_INTEGER);
  if (currentVersion !== null) positiveInteger(currentVersion, "currentVersion", 1, Number.MAX_SAFE_INTEGER);
  if (operation !== "upsert" && operation !== "delete") bad("Search index operation must be upsert or delete.");
  if (currentVersion === null || incoming > (currentVersion as number)) {
    return Object.freeze({ apply: true, reason: "newer_version" as const, operation, version: incoming });
  }
  if (incoming < (currentVersion as number)) {
    return Object.freeze({ apply: false, reason: "stale_event" as const, operation, version: incoming });
  }
  return Object.freeze({ apply: false, reason: "duplicate_version" as const, operation, version: incoming });
}

/**
 * Validates indexed candidates against tenant/resource/classification constraints.
 * The returned candidates still require a fresh source-record IAM check.
 */
export function validateSearchCandidates(value: unknown, trustedSearchContext: unknown, now = new Date()) {
  const context = trustedContext(trustedSearchContext, true);
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype || value.length > 50) bad("Search candidates must be a bounded ordinary array.");
  const keys = Reflect.ownKeys(value);
  if (keys.length !== value.length + 1 || !keys.includes("length")) bad("Search candidates must be dense and contain no extra properties.");
  const items = [];
  for (let index = 0; index < value.length; index++) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (!descriptor || descriptor.enumerable !== true || !("value" in descriptor)) bad("Search candidates cannot contain holes or accessors.");
    const projection = createSearchIndexProjection(descriptor.value, {
      tenantId: context.tenantId,
      allowedResourceTypes: context.allowedResourceTypes,
      allowedClassifications: context.allowedClassifications
    }, now);
    items.push(projection);
  }
  return Object.freeze({
    items: Object.freeze(items),
    authorizationRequired: true as const,
    exactCountsExposed: false as const
  });
}
