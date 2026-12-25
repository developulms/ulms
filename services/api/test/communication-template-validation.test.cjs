const test = require("node:test");
const assert = require("node:assert/strict");
const { BadRequestException } = require("@nestjs/common");
const {
  validateCreateCommunicationTemplate,
  validateCreateCommunicationTemplateVersion,
  validatePublishCommunicationTemplateVersion
} = require("../dist/notifications/templates.validation");

const create = {
  code: "enrolment-confirmation",
  name: "Enrolment confirmation",
  locale: "en-GB",
  subject: "Welcome {{studentName}}",
  body: "Your enrolment reference is {{reference}}.",
  variables: ["studentName", "reference"]
};

test("accepts a localized template with declared placeholders", () => {
  assert.doesNotThrow(() => validateCreateCommunicationTemplate(create));
});

test("rejects undeclared or malformed placeholders and duplicate variables", () => {
  assert.throws(() => validateCreateCommunicationTemplate({ ...create, variables: ["studentName"] }), BadRequestException);
  assert.throws(() => validateCreateCommunicationTemplate({ ...create, variables: ["studentName", "studentName", "reference"] }), BadRequestException);
  assert.throws(() => validateCreateCommunicationTemplate({ ...create, body: "Broken {{reference" }), BadRequestException);
});

test("rejects invalid locale, unknown keys and malformed optimistic timestamps", () => {
  assert.throws(() => validateCreateCommunicationTemplate({ ...create, locale: "en-gb" }), BadRequestException);
  assert.throws(() => validateCreateCommunicationTemplate({ ...create, tenantId: "another-tenant" }), BadRequestException);
  assert.throws(() => validateCreateCommunicationTemplateVersion({
    subject: "Hello", body: "Body", variables: [], expectedUpdatedAt: "yesterday"
  }), BadRequestException);
  assert.throws(() => validatePublishCommunicationTemplateVersion({ expectedUpdatedAt: "yesterday" }), BadRequestException);
});
