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
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new TypeError("A people-document metadata object is required.");
  }
  if (!IDENTIFIER.test(input.documentId) || !IDENTIFIER.test(input.subjectResourceId)) {
    throw new TypeError("Document and subject identifiers must be valid.");
  }
  if (!PEOPLE_DOCUMENT_CATEGORIES.includes(input.category)) {
    throw new TypeError("A supported people-document category is required.");
  }
  if (!PEOPLE_DOCUMENT_ACCESS_SCOPES.includes(input.accessScope)) {
    throw new TypeError("A restrictive document access scope is required.");
  }
  if (typeof input.originalFilename !== "string" ||
      input.originalFilename.length < 1 ||
      input.originalFilename.length > 160 ||
      /[\\/\u0000-\u001f\u007f]/.test(input.originalFilename) ||
      input.originalFilename === "." || input.originalFilename === "..") {
    throw new TypeError("The original filename is invalid.");
  }
  if (!PEOPLE_DOCUMENT_MEDIA_TYPES.includes(input.mediaType)) {
    throw new TypeError("The document media type is not approved.");
  }
  if (!Number.isSafeInteger(input.sizeBytes) || input.sizeBytes < 1 || input.sizeBytes > MAX_DOCUMENT_BYTES) {
    throw new TypeError("Document size must be a positive integer no greater than 25 MiB.");
  }
  if (!OPAQUE_STORAGE_KEY.test(input.storageObjectKey)) {
    throw new TypeError("A non-path, opaque storage object key is required.");
  }
  if (!SHA256.test(input.sha256)) {
    throw new TypeError("A lowercase SHA-256 integrity digest is required.");
  }
  if (!IDENTIFIER.test(input.retentionPolicyId)) {
    throw new TypeError("A valid retention policy identifier is required.");
  }
  if (!isIsoDate(input.uploadedAt) || !isIsoDate(input.retainUntil)) {
    throw new TypeError("Upload and retention timestamps must be valid UTC ISO-8601 timestamps.");
  }
  if (Date.parse(input.retainUntil) < Date.parse(input.uploadedAt)) {
    throw new TypeError("The retention end cannot precede the upload timestamp.");
  }

  return Object.freeze({ ...input, schemaVersion: 1 as const });
}
