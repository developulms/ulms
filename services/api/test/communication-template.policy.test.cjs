const test = require("node:test");
const assert = require("node:assert/strict");
const { BadRequestException } = require("@nestjs/common");
const {
  normalizeCommunicationTemplate,
  renderCommunicationTemplate
} = require("../dist/notifications/communication-template.policy");

const template = (overrides = {}) => ({
  templateId: "exam-reminder",
  locale: "en-us",
  version: 1,
  subject: "Exam reminder for {{studentName}}",
  body: "Hello {{studentName}}, your exam is on {{examDate}}.",
  variables: ["studentName", "examDate"],
  requiredVariables: ["studentName", "examDate"],
  ...overrides
});

test("normalizes locale, version and declared variables into immutable template metadata", () => {
  const value = normalizeCommunicationTemplate(template());
  assert.equal(value.locale, "en-US");
  assert.deepEqual(value.variables, ["examDate", "studentName"]);
  assert.equal(Object.isFrozen(value), true);
  assert.equal(Object.isFrozen(value.variables), true);
});

test("renders plain-text subject and body using declared values", () => {
  const value = normalizeCommunicationTemplate(template());
  assert.deepEqual(renderCommunicationTemplate(value, {
    studentName: "Amina", examDate: "2027-01-12"
  }), {
    subject: "Exam reminder for Amina",
    body: "Hello Amina, your exam is on 2027-01-12."
  });
});

test("keeps inserted values as literal text and does not interpret markup", () => {
  const value = normalizeCommunicationTemplate(template());
  const rendered = renderCommunicationTemplate(value, {
    studentName: "<img src=x onerror=alert(1)>", examDate: "tomorrow"
  });
  assert.match(rendered.subject, /<img src=x onerror=alert\(1\)>/);
});

test("rejects undeclared, malformed and missing placeholders", () => {
  assert.throws(() => normalizeCommunicationTemplate(template({
    body: "Hello {{unknown}}", variables: ["studentName", "examDate"]
  })), BadRequestException);
  assert.throws(() => normalizeCommunicationTemplate(template({ body: "Hello {studentName}" })), BadRequestException);
  const value = normalizeCommunicationTemplate(template());
  assert.throws(() => renderCommunicationTemplate(value, { studentName: "Amina" }), BadRequestException);
  assert.throws(() => renderCommunicationTemplate(value, {
    studentName: "Amina", examDate: "today", tenantId: "tenant-b"
  }), BadRequestException);
});

test("rejects unsafe metadata shapes, invalid locale and invalid versions", () => {
  for (const overrides of [
    { templateId: "../other" },
    { locale: "not a locale" },
    { version: 0 },
    { version: Number.MAX_SAFE_INTEGER + 1 },
    { variables: ["name", "name"] },
    { requiredVariables: ["missing"] },
    { extra: true }
  ]) assert.throws(() => normalizeCommunicationTemplate(template(overrides)), BadRequestException);
});

test("rejects non-scalar and oversized interpolation values", () => {
  const value = normalizeCommunicationTemplate(template());
  assert.throws(() => renderCommunicationTemplate(value, {
    studentName: { value: "Amina" }, examDate: "today"
  }), BadRequestException);
  assert.throws(() => renderCommunicationTemplate(value, {
    studentName: "x".repeat(2001), examDate: "today"
  }), BadRequestException);
});
