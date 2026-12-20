const test = require("node:test");
const assert = require("node:assert/strict");
const { BadRequestException } = require("@nestjs/common");
const {
  validateCreateCommunicationTemplate,
  validateCreateCommunicationTemplateVersion,
  validatePublishCommunicationTemplateVersion
} = require("../dist/notifications/templates.validation");

const valid = {
  code: "enrolment-confirmation", name: "Enrolment confirmation", locale: "en-GB",
  subject: "Welcome {{studentName}}", body: "Reference {{reference}}",
  variables: ["studentName", "reference"]
};

test("accepts a localized template with explicitly declared placeholders", () => {
  assert.doesNotThrow(() => validateCreateCommunicationTemplate(valid));
});

test("rejects undeclared, malformed and duplicate placeholders or variables", () => {
  assert.throws(() => validateCreateCommunicationTemplate({ ...valid, variables: ["studentName"] }), BadRequestException);
  assert.throws(() => validateCreateCommunicationTemplate({ ...valid, body: "Hello {{student-name}}" }), BadRequestException);
  assert.throws(() => validateCreateCommunicationTemplate({ ...valid, variables: ["studentName", "studentName", "reference"] }), BadRequestException);
});

test("rejects invalid locale, unsafe code and unsupported payload keys", () => {
  assert.throws(() => validateCreateCommunicationTemplate({ ...valid, locale: "en_gb" }), BadRequestException);
  assert.throws(() => validateCreateCommunicationTemplate({ ...valid, code: "../welcome" }), BadRequestException);
  assert.throws(() => validateCreateCommunicationTemplate({ ...valid, tenantId: "other-tenant" }), BadRequestException);
});

test("requires canonical optimistic concurrency for draft versions and publication", () => {
  assert.doesNotThrow(() => validateCreateCommunicationTemplateVersion({
    subject: "Welcome {{studentName}}", body: "Reference {{reference}}",
    variables: ["studentName", "reference"], expectedUpdatedAt: "2026-12-20T10:00:00.000Z"
  }));
  assert.throws(() => validateCreateCommunicationTemplateVersion({
    subject: "Welcome", body: "Body", variables: [], expectedUpdatedAt: "today"
  }), BadRequestException);
  assert.doesNotThrow(() => validatePublishCommunicationTemplateVersion({
    expectedUpdatedAt: "2026-12-20T10:00:00.000Z"
  }));
  assert.throws(() => validatePublishCommunicationTemplateVersion({
    expectedUpdatedAt: "2026-12-20T10:00:00Z"
  }), BadRequestException);
});
