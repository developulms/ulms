import { BadRequestException } from "@nestjs/common";
import { types as utilTypes } from "node:util";

const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:@/-]{0,127}$/;
const SHA256 = /^[a-f0-9]{64}$/;
const MAX_DOCUMENT_BYTES = 25 * 1024 * 1024;
const DOCUMENT_TYPES = new Set(["identity_document","enrollment_proof","qualification","employment_contract","professional_license","award_certificate","other"]);
const MEDIA_TYPES = new Set(["application/pdf","image/jpeg","image/png","image/webp","application/vnd.openxmlformats-officedocument.wordprocessingml.document"]);
const CLASSIFICATIONS = new Set(["internal","confidential","restricted"]);
const ACCESS_POLICIES = new Set(["subject-and-authorized-staff","authorized-staff-only","registrar-only"]);
const RESTRICTED_TYPES = new Set(["identity_document","employment_contract","professional_license"]);
const CONFIDENTIAL_TYPES = new Set(["enrollment_proof","qualification","award_certificate"]);

export type PersonDocumentType = "identity_document" | "enrollment_proof" | "qualification" | "employment_contract" | "professional_license" | "award_certificate" | "other";
export type DocumentClassification = "internal" | "confidential" | "restricted";
export type DocumentAccessPolicy = "subject-and-authorized-staff" | "authorized-staff-only" | "registrar-only";
export interface PersonDocumentMetadata {
  readonly tenantId: string;
  readonly documentId: string;
  readonly subjectId: string;
  readonly documentType: PersonDocumentType;
  readonly storageObjectId: string;
  readonly mediaType: string;
  readonly sizeBytes: number;
  readonly sha256: string;
  readonly issuedAt: string;
  readonly expiresAt?: string;
  readonly classification: DocumentClassification;
  readonly accessPolicy: DocumentAccessPolicy;
  readonly retentionPolicyId: string;
  readonly uploadedBy: string;
  readonly createdAt: string;
  readonly reason: string;
  readonly state: "quarantined" | "available" | "revoked";
  readonly releasedBy?: string;
  readonly releasedAt?: string;
  readonly releaseReason?: string;
  readonly revokedBy?: string;
  readonly revokedAt?: string;
  readonly revokeReason?: string;
}

function fail(message: string): never { throw new BadRequestException(message); }
function strictRecord(value: unknown, allowed: readonly string[], required: readonly string[], field: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value) || utilTypes.isProxy(value)) fail(field + " must be a plain object.");
  try {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) fail(field + " must be a plain object.");
    const snapshot: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    const keys = Reflect.ownKeys(value);
    if (keys.some(key => typeof key !== "string" || !allowed.includes(key))) fail(field + " contains unsupported fields.");
    for (const key of keys as string[]) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !("value" in descriptor) || descriptor.enumerable !== true) fail(field + " cannot contain accessor or non-enumerable properties.");
      snapshot[key] = descriptor.value;
    }
    for (const key of required) if (!Object.prototype.hasOwnProperty.call(snapshot, key)) fail(field + "." + key + " is required.");
    return snapshot;
  } catch {
    fail(field + " could not be safely inspected.");
  }
}
function identifier(value: unknown, field: string): string {
  if (typeof value !== "string" || !IDENTIFIER.test(value) || value.trim() !== value) fail(field + " must be a valid identifier.");
  return value;
}
function boundedText(value: unknown, field: string, max = 500): string {
  if (typeof value !== "string" || value.trim() !== value || value.length < 1 || value.length > max) fail(field + " must be non-empty trimmed text of at most " + max + " characters.");
  return value;
}
function timestamp(value: unknown, field: string): string {
  if (typeof value !== "string" || value.length > 40) fail(field + " must be a canonical UTC ISO timestamp.");
  const parsed = new Date(value);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString() !== value) fail(field + " must be a canonical UTC ISO timestamp.");
  return value;
}
function assertTenant(metadata: unknown, trustedTenantId: string): Record<string, unknown> {
  const value = strictRecord(metadata,
    ["tenantId","documentId","subjectId","documentType","storageObjectId","mediaType","sizeBytes","sha256","issuedAt","expiresAt","classification","accessPolicy","retentionPolicyId","uploadedBy","createdAt","reason","state","releasedBy","releasedAt","releaseReason","revokedBy","revokedAt","revokeReason"],
    ["tenantId","documentId","subjectId","documentType","storageObjectId","mediaType","sizeBytes","sha256","issuedAt","classification","accessPolicy","retentionPolicyId","uploadedBy","createdAt","reason","state"],
    "document metadata");
  if (value.tenantId !== trustedTenantId) fail("Document metadata is outside the trusted tenant scope.");
  const base = createPersonDocumentMetadata({
    documentId:value.documentId, subjectId:value.subjectId, documentType:value.documentType,
    storageObjectId:value.storageObjectId, mediaType:value.mediaType, sizeBytes:value.sizeBytes,
    sha256:value.sha256, issuedAt:value.issuedAt, ...(value.expiresAt === undefined ? {} : {expiresAt:value.expiresAt}),
    classification:value.classification, accessPolicy:value.accessPolicy, retentionPolicyId:value.retentionPolicyId,
    uploadedBy:value.uploadedBy, createdAt:value.createdAt, reason:value.reason
  }, trustedTenantId);
  if (value.state === "quarantined") {
    if (["releasedBy","releasedAt","releaseReason","revokedBy","revokedAt","revokeReason"].some(key => value[key] !== undefined)) fail("Quarantined document cannot contain release or revocation metadata.");
    return base as unknown as Record<string, unknown>;
  }
  const releasedBy = identifier(value.releasedBy, "releasedBy");
  const releasedAt = timestamp(value.releasedAt, "releasedAt");
  const releaseReason = boundedText(value.releaseReason, "releaseReason");
  if (releasedBy === base.uploadedBy || releasedAt < base.createdAt) fail("Document release metadata is inconsistent with its upload lifecycle.");
  if (value.state === "available") {
    if (["revokedBy","revokedAt","revokeReason"].some(key => value[key] !== undefined)) fail("Available document cannot contain revocation metadata.");
    return {...base,state:"available",releasedBy,releasedAt,releaseReason};
  }
  if (value.state === "revoked") {
    const revokedBy = identifier(value.revokedBy, "revokedBy");
    const revokedAt = timestamp(value.revokedAt, "revokedAt");
    const revokeReason = boundedText(value.revokeReason, "revokeReason");
    if (revokedAt < releasedAt) fail("Document revocation cannot precede release.");
    return {...base,state:"revoked",releasedBy,releasedAt,releaseReason,revokedBy,revokedAt,revokeReason};
  }
  fail("Document lifecycle state is invalid.");
}

/** Metadata-only document policy. Binary bytes, storage access, malware scanning and authorization belong to separate infrastructure/service boundaries. */
export function createPersonDocumentMetadata(input: unknown, trustedTenantId: unknown): PersonDocumentMetadata {
  const tenantId = identifier(trustedTenantId, "trustedTenantId");
  const source = strictRecord(input,
    ["documentId","subjectId","documentType","storageObjectId","mediaType","sizeBytes","sha256","issuedAt","expiresAt","classification","accessPolicy","retentionPolicyId","uploadedBy","createdAt","reason"],
    ["documentId","subjectId","documentType","storageObjectId","mediaType","sizeBytes","sha256","issuedAt","classification","accessPolicy","retentionPolicyId","uploadedBy","createdAt","reason"],
    "document");
  const documentType = source.documentType;
  if (typeof documentType !== "string" || !DOCUMENT_TYPES.has(documentType)) fail("documentType is unsupported.");
  const storageObjectId = identifier(source.storageObjectId, "storageObjectId");
  if (storageObjectId.startsWith("/") || storageObjectId.includes("..") || storageObjectId.includes("\\") || storageObjectId.includes("://")) fail("storageObjectId must be an opaque storage reference, not a path or URL.");
  const mediaType = source.mediaType;
  if (typeof mediaType !== "string" || !MEDIA_TYPES.has(mediaType)) fail("mediaType is not an allowed document type.");
  const sha256 = source.sha256;
  if (typeof sha256 !== "string" || !SHA256.test(sha256)) fail("sha256 must be a lowercase SHA-256 digest.");
  if (!Number.isSafeInteger(source.sizeBytes) || (source.sizeBytes as number) < 1 || (source.sizeBytes as number) > MAX_DOCUMENT_BYTES) fail("sizeBytes must be between 1 byte and 25 MiB.");
  const issuedAt = timestamp(source.issuedAt, "issuedAt");
  const expiresAt = source.expiresAt === undefined ? undefined : timestamp(source.expiresAt, "expiresAt");
  if (expiresAt && expiresAt <= issuedAt) fail("expiresAt must follow issuedAt.");
  if (typeof source.classification !== "string" || !CLASSIFICATIONS.has(source.classification)) fail("classification is unsupported.");
  if (typeof source.accessPolicy !== "string" || !ACCESS_POLICIES.has(source.accessPolicy)) fail("accessPolicy is unsupported.");
  if (RESTRICTED_TYPES.has(documentType) && source.classification !== "restricted") fail("This document type requires restricted classification.");
  if (CONFIDENTIAL_TYPES.has(documentType) && source.classification === "internal") fail("This document type requires confidential or restricted classification.");
  return Object.freeze({
    tenantId, documentId: identifier(source.documentId, "documentId"), subjectId: identifier(source.subjectId, "subjectId"),
    documentType: documentType as PersonDocumentType, storageObjectId, mediaType,
    sizeBytes: source.sizeBytes as number, sha256, issuedAt, ...(expiresAt ? { expiresAt } : {}),
    classification: source.classification as DocumentClassification, accessPolicy: source.accessPolicy as DocumentAccessPolicy,
    retentionPolicyId: identifier(source.retentionPolicyId, "retentionPolicyId"), uploadedBy: identifier(source.uploadedBy, "uploadedBy"),
    createdAt: timestamp(source.createdAt, "createdAt"), reason: boundedText(source.reason, "reason"),
    state: "quarantined"
  });
}

/** Release requires a clean scan and a reviewer distinct from the uploader. This does not itself run a scanner or grant access. */
export function releasePersonDocument(metadata: unknown, trustedTenantId: unknown, input: unknown): PersonDocumentMetadata {
  const tenantId = identifier(trustedTenantId, "trustedTenantId");
  const current = assertTenant(metadata, tenantId);
  const source = strictRecord(input, ["approvedBy","releasedAt","scanResult","reason"], ["approvedBy","releasedAt","scanResult","reason"], "release");
  if (current.state !== "quarantined") fail("Only quarantined documents can be released.");
  if (source.scanResult !== "clean") fail("A document can be released only after a clean malware scan.");
  const approvedBy = identifier(source.approvedBy, "approvedBy");
  if (approvedBy === current.uploadedBy) fail("Document release requires a reviewer other than the uploader.");
  const releasedAt = timestamp(source.releasedAt, "releasedAt");
  if (releasedAt < String(current.createdAt)) fail("Document release cannot precede upload.");
  return Object.freeze({...current, state:"available", releasedBy:approvedBy, releasedAt, releaseReason:boundedText(source.reason,"reason")}) as unknown as PersonDocumentMetadata;
}

/** Revocation is terminal and attributable; deleting or replacing binary storage is a separate governed operation. */
export function revokePersonDocument(metadata: unknown, trustedTenantId: unknown, input: unknown): PersonDocumentMetadata {
  const tenantId = identifier(trustedTenantId, "trustedTenantId");
  const current = assertTenant(metadata, tenantId);
  const source = strictRecord(input, ["revokedBy","revokedAt","reason"], ["revokedBy","revokedAt","reason"], "revocation");
  if (current.state !== "available") fail("Only available documents can be revoked.");
  const revokedAt = timestamp(source.revokedAt, "revokedAt");
  if (revokedAt < String(current.releasedAt)) fail("Document revocation cannot precede release.");
  return Object.freeze({...current, state:"revoked", revokedBy:identifier(source.revokedBy,"revokedBy"), revokedAt, revokeReason:boundedText(source.reason,"reason")}) as unknown as PersonDocumentMetadata;
}
