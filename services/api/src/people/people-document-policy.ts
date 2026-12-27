import { types as utilTypes } from "node:util";

export const PEOPLE_DOCUMENT_CATEGORIES = [
  "identity",
  "qualification",
  "employment",
  "professional_credential",
  "other"
] as const;

export const PEOPLE_DOCUMENT_ACCESS_SCOPES = [
  "subject_and_authorized_staff",
  "authorized_office_only"
] as const;

export const PEOPLE_DOCUMENT_MEDIA_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png"
] as const;

export interface PeopleDocumentMetadataInput {
  documentId: string;
  subjectResourceId: string;
  category: typeof PEOPLE_DOCUMENT_CATEGORIES[number];
  accessScope: typeof PEOPLE_DOCUMENT_ACCESS_SCOPES[number];
  originalFilename: string;
  mediaType: typeof PEOPLE_DOCUMENT_MEDIA_TYPES[number];
  sizeBytes: number;
  storageObjectKey: string;
  sha256: string;
  retentionPolicyId: string;
  uploadedAt: string;
  retainUntil: string;
}

export interface PeopleDocumentMetadata extends PeopleDocumentMetadataInput {
  schemaVersion: 1;
}

const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const OPAQUE_STORAGE_KEY = /^[A-Za-z0-9_-]{20,128}$/;
const SHA256 = /^[a-f0-9]{64}$/;
const MAX_DOCUMENT_BYTES = 25 * 1024 * 1024;
const METADATA_KEYS = [
  "documentId",
  "subjectResourceId",
  "category",
  "accessScope",
  "originalFilename",
  "mediaType",
  "sizeBytes",
  "storageObjectKey",
  "sha256",
  "retentionPolicyId",
  "uploadedAt",
  "retainUntil"
] as const;

function snapshotMetadataInput(value: unknown): PeopleDocumentMetadataInput {
  if (typeof value !== "object" || value === null || Array.isArray(value) || utilTypes.isProxy(value)) {
    throw new TypeError("A plain people-document metadata object is required.");
  }

  let prototype: object | null;
  let keys: (string | symbol)[];
  let descriptors: PropertyDescriptorMap;
  try {
    prototype = Object.getPrototypeOf(value);
    keys = Reflect.ownKeys(value);
    descriptors = Object.getOwnPropertyDescriptors(value);
  } catch {
    throw new TypeError("People-document metadata must be safely readable.");
  }

  if (prototype !== Object.prototype && prototype !== null) {
    throw new TypeError("People-document metadata must be a plain object.");
  }
  if (keys.some(key => typeof key !== "string" || !METADATA_KEYS.includes(key as typeof METADATA_KEYS[number]))) {
    throw new TypeError("People-document metadata contains unsupported fields.");
  }

  const snapshot: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const key of keys as string[]) {
    const descriptor = descriptors[key];
    if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
      throw new TypeError("People-document metadata must contain only enumerable data properties.");
    }
    snapshot[key] = descriptor.value;
  }
  for (const key of METADATA_KEYS) {
    if (!Object.prototype.hasOwnProperty.call(snapshot, key)) {
      throw new TypeError("People-document metadata is missing a required field.");
    }
  }
  return snapshot as unknown as PeopleDocumentMetadataInput;
}

function isIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value)) {
    return false;
  }
  const parsed = new Date(value);
  if (!Number.isFinite(parsed.getTime())) return false;
  const canonical = parsed.toISOString().replace(/\.000Z$/, "Z");
  return canonical === value.replace(/\.000Z$/, "Z");
}

/**
 * Validates metadata only. It does not upload, scan, authorize, retain or delete
 * the referenced object; those operations belong to trusted storage workflows.
 */
export function createPeopleDocumentMetadata(
  input: PeopleDocumentMetadataInput
): PeopleDocumentMetadata {
  const snapshot = snapshotMetadataInput(input);
  if (!IDENTIFIER.test(snapshot.documentId) || !IDENTIFIER.test(snapshot.subjectResourceId)) {
    throw new TypeError("Document and subject identifiers must be valid.");
  }
  if (!PEOPLE_DOCUMENT_CATEGORIES.includes(snapshot.category)) {
    throw new TypeError("A supported people-document category is required.");
  }
  if (!PEOPLE_DOCUMENT_ACCESS_SCOPES.includes(snapshot.accessScope)) {
    throw new TypeError("A restrictive document access scope is required.");
  }
  if (typeof snapshot.originalFilename !== "string" ||
      snapshot.originalFilename.length < 1 ||
      snapshot.originalFilename.length > 160 ||
      /[\\/\u0000-\u001f\u007f]/.test(snapshot.originalFilename) ||
      snapshot.originalFilename === "." || snapshot.originalFilename === "..") {
    throw new TypeError("The original filename is invalid.");
  }
  if (!PEOPLE_DOCUMENT_MEDIA_TYPES.includes(snapshot.mediaType)) {
    throw new TypeError("The document media type is not approved.");
  }
  if (!Number.isSafeInteger(snapshot.sizeBytes) || snapshot.sizeBytes < 1 || snapshot.sizeBytes > MAX_DOCUMENT_BYTES) {
    throw new TypeError("Document size must be a positive integer no greater than 25 MiB.");
  }
  if (!OPAQUE_STORAGE_KEY.test(snapshot.storageObjectKey)) {
    throw new TypeError("A non-path, opaque storage object key is required.");
  }
  if (!SHA256.test(snapshot.sha256)) {
    throw new TypeError("A lowercase SHA-256 integrity digest is required.");
  }
  if (!IDENTIFIER.test(snapshot.retentionPolicyId)) {
    throw new TypeError("A valid retention policy identifier is required.");
  }
  if (!isIsoDate(snapshot.uploadedAt) || !isIsoDate(snapshot.retainUntil)) {
    throw new TypeError("Upload and retention timestamps must be valid UTC ISO-8601 timestamps.");
  }
  if (Date.parse(snapshot.retainUntil) < Date.parse(snapshot.uploadedAt)) {
    throw new TypeError("The retention end cannot precede the upload timestamp.");
  }

  return Object.freeze({ ...snapshot, schemaVersion: 1 as const });
}
