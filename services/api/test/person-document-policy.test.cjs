const test = require("node:test");
const assert = require("node:assert/strict");
const { BadRequestException } = require("@nestjs/common");
const { createPersonDocumentMetadata, releasePersonDocument, revokePersonDocument } = require("../dist/people/person-document-policy");

const tenant = "tenant-a";
const input = (overrides = {}) => ({
  documentId: "document-001", subjectId: "person-001", documentType: "qualification",
  storageObjectId: "tenant-a/object-001", mediaType: "application/pdf", sizeBytes: 2048,
  sha256: "a".repeat(64), issuedAt: "2026-01-01T00:00:00.000Z",
  expiresAt: "2030-01-01T00:00:00.000Z", classification: "confidential",
  accessPolicy: "subject-and-authorized-staff", retentionPolicyId: "people-records-v1",
  uploadedBy: "staff-uploader", createdAt: "2026-01-02T00:00:00.000Z",
  reason: "Qualification evidence upload", ...overrides
});
const cleanRelease = (overrides = {}) => ({approvedBy:"registrar-reviewer",releasedAt:"2026-01-03T00:00:00.000Z",scanResult:"clean",reason:"Malware scan passed and metadata reviewed",...overrides});

test("creates immutable tenant-bound metadata in quarantine without storing file bytes", () => {
  const document = createPersonDocumentMetadata(input(), tenant);
  assert.equal(document.tenantId, tenant);
  assert.equal(document.state, "quarantined");
  assert.equal(document.storageObjectId, "tenant-a/object-001");
  assert.equal(Object.isFrozen(document), true);
  assert.equal("content" in document, false);
  assert.equal("url" in document, false);
});

test("rejects client tenant fields, unknown properties and accessors", () => {
  assert.throws(() => createPersonDocumentMetadata({...input(),tenantId:tenant},tenant), BadRequestException);
  assert.throws(() => createPersonDocumentMetadata({...input(),publicUrl:"https://example.test/doc"},tenant), BadRequestException);
  const accessor = input();
  Object.defineProperty(accessor,"subjectId",{get:()=> "person-001",enumerable:true});
  assert.throws(() => createPersonDocumentMetadata(accessor,tenant), BadRequestException);
  assert.throws(() => createPersonDocumentMetadata(input(),"bad tenant"), BadRequestException);
});

test("enforces opaque storage references, media allowlist, checksum and size bounds", () => {
  for (const change of [
    {storageObjectId:"../secret"},{storageObjectId:"https://bucket/doc.pdf"},
    {mediaType:"text/html"},{sha256:"ABCDEF"},{sizeBytes:0},{sizeBytes:25*1024*1024+1},
    {sizeBytes:1.5}
  ]) assert.throws(() => createPersonDocumentMetadata(input(change),tenant), BadRequestException);
});

test("enforces valid canonical timestamps and expiration after issue", () => {
  for (const change of [
    {issuedAt:"tomorrow"},{createdAt:"2026-01-02T00:00:00Z"},
    {expiresAt:"2025-12-31T00:00:00.000Z"},{expiresAt:"not-a-date"}
  ]) assert.throws(() => createPersonDocumentMetadata(input(change),tenant), BadRequestException);
});

test("requires sensitive document classes to use the required classification", () => {
  assert.throws(() => createPersonDocumentMetadata(input({documentType:"identity_document",classification:"confidential"}),tenant), BadRequestException);
  assert.throws(() => createPersonDocumentMetadata(input({documentType:"employment_contract",classification:"internal"}),tenant), BadRequestException);
  assert.throws(() => createPersonDocumentMetadata(input({documentType:"qualification",classification:"internal"}),tenant), BadRequestException);
  assert.throws(() => createPersonDocumentMetadata(input({documentType:"other",classification:"public"}),tenant), BadRequestException);
});

test("releases only after clean scan and independent approval", () => {
  const document = createPersonDocumentMetadata(input(),tenant);
  const released = releasePersonDocument(document,tenant,cleanRelease());
  assert.equal(released.state,"available");
  assert.equal(released.releasedBy,"registrar-reviewer");
  assert.equal(Object.isFrozen(released),true);
  assert.throws(() => releasePersonDocument(document,tenant,cleanRelease({scanResult:"pending"})),BadRequestException);
  assert.throws(() => releasePersonDocument(document,tenant,cleanRelease({approvedBy:"staff-uploader"})),BadRequestException);
  assert.throws(() => releasePersonDocument(released,tenant,cleanRelease()),BadRequestException);
  assert.throws(() => releasePersonDocument(document,"tenant-b",cleanRelease()),BadRequestException);
});

test("revocation is tenant-bound, attributable and terminal", () => {
  const released = releasePersonDocument(createPersonDocumentMetadata(input(),tenant),tenant,cleanRelease());
  const revoked = revokePersonDocument(released,tenant,{revokedBy:"registrar-admin",revokedAt:"2026-01-04T00:00:00.000Z",reason:"Document superseded by verified replacement"});
  assert.equal(revoked.state,"revoked");
  assert.equal(revoked.revokedBy,"registrar-admin");
  assert.throws(() => revokePersonDocument(revoked,tenant,{revokedBy:"registrar-admin",revokedAt:"2026-01-05T00:00:00.000Z",reason:"Repeat"}),BadRequestException);
  assert.throws(() => revokePersonDocument(released,"tenant-b",{revokedBy:"registrar-admin",revokedAt:"2026-01-05T00:00:00.000Z",reason:"Wrong tenant"}),BadRequestException);
  assert.throws(() => revokePersonDocument(createPersonDocumentMetadata(input(),tenant),tenant,{revokedBy:"registrar-admin",revokedAt:"2026-01-05T00:00:00.000Z",reason:"Not released"}),BadRequestException);
});

test("rejects symbol and non-enumerable properties at creation, release and revocation boundaries", () => {
  const symbolInput = { ...input(), [Symbol("hidden")]: "value" };
  assert.throws(() => createPersonDocumentMetadata(symbolInput, tenant), BadRequestException);
  const hiddenInput = input();
  Object.defineProperty(hiddenInput, "documentId", { value: "document-001", enumerable: false });
  assert.throws(() => createPersonDocumentMetadata(hiddenInput, tenant), BadRequestException);

  const document = createPersonDocumentMetadata(input(), tenant);
  const hiddenRelease = cleanRelease();
  Object.defineProperty(hiddenRelease, "approvedBy", { value: "registrar-reviewer", enumerable: false });
  assert.throws(() => releasePersonDocument(document, tenant, hiddenRelease), BadRequestException);
  const symbolRelease = { ...cleanRelease(), [Symbol("hidden")]: "value" };
  assert.throws(() => releasePersonDocument(document, tenant, symbolRelease), BadRequestException);

  const released = releasePersonDocument(document, tenant, cleanRelease());
  const hiddenRevocation = { revokedBy: "registrar-admin", revokedAt: "2026-01-04T00:00:00.000Z", reason: "Superseded" };
  Object.defineProperty(hiddenRevocation, "reason", { value: "Superseded", enumerable: false });
  assert.throws(() => revokePersonDocument(released, tenant, hiddenRevocation), BadRequestException);
  assert.throws(() => revokePersonDocument(released, tenant, { ...hiddenRevocation, [Symbol("hidden")]: true }), BadRequestException);
});

test("rejects malformed stored lifecycle metadata before release or revocation", () => {
  const quarantined = createPersonDocumentMetadata(input(), tenant);
  assert.throws(() => releasePersonDocument({ ...quarantined, state: "available" }, tenant, cleanRelease()), BadRequestException);
  assert.throws(() => releasePersonDocument({ ...quarantined, uploadedBy: " " }, tenant, cleanRelease()), BadRequestException);
  assert.throws(() => releasePersonDocument({ ...quarantined, sizeBytes: 0 }, tenant, cleanRelease()), BadRequestException);
  const released = releasePersonDocument(quarantined, tenant, cleanRelease());
  assert.throws(() => revokePersonDocument({ ...released, releasedBy: "staff-uploader" }, tenant, {
    revokedBy: "registrar-admin", revokedAt: "2026-01-04T00:00:00.000Z", reason: "Superseded"
  }), BadRequestException);
  assert.throws(() => revokePersonDocument({ ...released, releasedAt: "not-a-date" }, tenant, {
    revokedBy: "registrar-admin", revokedAt: "2026-01-04T00:00:00.000Z", reason: "Superseded"
  }), BadRequestException);
  const revoked = revokePersonDocument(released, tenant, {
    revokedBy: "registrar-admin", revokedAt: "2026-01-04T00:00:00.000Z", reason: "Superseded"
  });
  assert.throws(() => revokePersonDocument({ ...revoked, revokedAt: "2026-01-02T00:00:00.000Z" }, tenant, {
    revokedBy: "registrar-admin", revokedAt: "2026-01-05T00:00:00.000Z", reason: "Again"
  }), BadRequestException);
});

test("enforces monotonic timestamps at the transition that writes them", () => {
  const document = createPersonDocumentMetadata(input(), tenant);
  assert.throws(() => releasePersonDocument(document, tenant, cleanRelease({ releasedAt: "2026-01-01T00:00:00.000Z" })), BadRequestException);
  const released = releasePersonDocument(document, tenant, cleanRelease());
  assert.throws(() => revokePersonDocument(released, tenant, {
    revokedBy: "registrar-admin", revokedAt: "2026-01-02T00:00:00.000Z", reason: "Invalid early revocation"
  }), BadRequestException);
  const revoked = revokePersonDocument(released, tenant, {
    revokedBy: "registrar-admin", revokedAt: "2026-01-04T00:00:00.000Z", reason: "Superseded"
  });
  assert.equal(revoked.state, "revoked");
});
test("rejects accessor-backed and symbol-keyed persisted metadata without invoking getters", () => {
  const document = createPersonDocumentMetadata(input(), tenant);
  let invoked = false;
  const accessor = { ...document };
  Object.defineProperty(accessor, "state", { enumerable: true, get() { invoked = true; return "quarantined"; } });
  assert.throws(() => releasePersonDocument(accessor, tenant, cleanRelease()), BadRequestException);
  assert.equal(invoked, false);
  assert.throws(() => releasePersonDocument({ ...document, [Symbol("hidden")]: true }, tenant, cleanRelease()), BadRequestException);
});

test("rejects proxy-backed inputs before descriptor traps can spoof metadata", () => {
  const proxiedInput = new Proxy(input(), {
    get(target, key, receiver) {
      if (key === "documentId") return "attacker-document";
      return Reflect.get(target, key, receiver);
    }
  });
  assert.throws(() => createPersonDocumentMetadata(proxiedInput, tenant), BadRequestException);

  const descriptorSpoof = new Proxy(input(), {
    getOwnPropertyDescriptor(target, key) {
      const descriptor = Reflect.getOwnPropertyDescriptor(target, key);
      if (key === "documentId" && descriptor) return { ...descriptor, value: "attacker-document" };
      return descriptor;
    }
  });
  assert.throws(() => createPersonDocumentMetadata(descriptorSpoof, tenant), BadRequestException);

  const document = createPersonDocumentMetadata(input(), tenant);
  const proxiedRelease = new Proxy(cleanRelease(), {
    getOwnPropertyDescriptor(target, key) {
      const descriptor = Reflect.getOwnPropertyDescriptor(target, key);
      if (key === "approvedBy" && descriptor) return { ...descriptor, value: "staff-uploader" };
      return descriptor;
    }
  });
  assert.throws(() => releasePersonDocument(document, tenant, proxiedRelease), BadRequestException);

  const proxiedStored = new Proxy(document, {
    getOwnPropertyDescriptor(target, key) {
      const descriptor = Reflect.getOwnPropertyDescriptor(target, key);
      if (key === "tenantId" && descriptor) return { ...descriptor, value: "tenant-attacker" };
      return descriptor;
    }
  });
  assert.throws(() => releasePersonDocument(proxiedStored, tenant, cleanRelease()), BadRequestException);

  const reflectionFailure = new Proxy(input(), {
    ownKeys() { throw new Error("reflection trap"); }
  });
  assert.throws(() => createPersonDocumentMetadata(reflectionFailure, tenant), BadRequestException);
});
