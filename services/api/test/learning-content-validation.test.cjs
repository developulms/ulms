const test = require("node:test");
const assert = require("node:assert/strict");
const { BadRequestException } = require("@nestjs/common");
const { validateCreateLearningContent, validateUpdateLearningContent } = require("../dist/learning/learning-content.validation");

test("accepts bounded versioned document and HTTPS link content", () => {
  assert.doesNotThrow(() => validateCreateLearningContent({
    courseOfferingId: "offering-1", contentType: "document", title: "Week one notes", body: "Plain text notes."
  }));
  assert.doesNotThrow(() => validateCreateLearningContent({
    courseOfferingId: "offering-1", contentType: "link", title: "Reference", body: "Read this source.",
    resourceUrl: "https://example.edu/resource"
  }));
});

test("rejects untrusted content fields, unsupported types and unsafe URLs", () => {
  assert.throws(() => validateCreateLearningContent({
    courseOfferingId: "offering-1", contentType: "script", title: "X", body: "Y"
  }), BadRequestException);
  assert.throws(() => validateCreateLearningContent({
    courseOfferingId: "offering-1", contentType: "link", title: "X", body: "Y",
    resourceUrl: "javascript:alert(1)"
  }), BadRequestException);
  assert.throws(() => validateCreateLearningContent({
    courseOfferingId: "offering-1", contentType: "document", title: "X", body: "Y", tenantId: "other"
  }), BadRequestException);
  assert.throws(() => validateCreateLearningContent({
    courseOfferingId: "offering-1", contentType: "document", title: " ", body: "Y"
  }), BadRequestException);
});

test("requires canonical optimistic concurrency for revisions", () => {
  assert.doesNotThrow(() => validateUpdateLearningContent({
    title: "Revised title", expectedUpdatedAt: "2026-12-20T10:00:00.000Z"
  }));
  assert.throws(() => validateUpdateLearningContent({
    body: "Revised body", expectedUpdatedAt: "yesterday"
  }), BadRequestException);
  assert.throws(() => validateUpdateLearningContent({
    expectedUpdatedAt: "2026-12-20T10:00:00.000Z"
  }), BadRequestException);
});
