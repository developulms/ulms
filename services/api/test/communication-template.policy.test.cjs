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

test("rejects getters, symbols, hidden fields, inherited records and proxies without evaluating them", () => {
  const value = normalizeCommunicationTemplate(template());
  let getterCalled = false;
  const accessor = { examDate: "today" };
  Object.defineProperty(accessor, "studentName", { enumerable: true, get() { getterCalled = true; return "Amina"; } });
  assert.throws(() => renderCommunicationTemplate(value, accessor), BadRequestException);
  assert.equal(getterCalled, false);
  const hidden = { studentName: "Amina", examDate: "today" };
  Object.defineProperty(hidden, "internal", { value: "secret", enumerable: false });
  assert.throws(() => renderCommunicationTemplate(value, hidden), BadRequestException);
  const symbol = { studentName: "Amina", examDate: "today", [Symbol("hidden")]: "x" };
  assert.throws(() => renderCommunicationTemplate(value, symbol), BadRequestException);
  const inherited = Object.assign(Object.create({ inherited: true }), { studentName: "Amina", examDate: "today" });
  assert.throws(() => renderCommunicationTemplate(value, inherited), BadRequestException);
  assert.throws(() => renderCommunicationTemplate(value, new Proxy({ studentName: "Amina", examDate: "today" }, {})), BadRequestException);
});

test("does not execute proxy reflection traps while snapshotting render inputs", () => {
  const value = normalizeCommunicationTemplate(template());
  let trapCalled = false;
  const hostile = new Proxy({ studentName: "Amina", examDate: "today" }, {
    ownKeys() { trapCalled = true; throw new Error("hostile reflection"); }
  });
  assert.throws(() => renderCommunicationTemplate(value, hostile), BadRequestException);
  assert.equal(trapCalled, false);
});


test("normalization snapshots ordinary data fields without invoking getters or proxy traps", () => {
  let getterCalled = false;
  const accessor = template();
  Object.defineProperty(accessor, "subject", {
    enumerable: true, get() { getterCalled = true; return "unexpected"; }
  });
  assert.throws(() => normalizeCommunicationTemplate(accessor), BadRequestException);
  assert.equal(getterCalled, false);

  let trapCalled = false;
  const hostile = new Proxy(template(), {
    ownKeys() { trapCalled = true; throw new Error("hostile reflection"); }
  });
  assert.throws(() => normalizeCommunicationTemplate(hostile), BadRequestException);
  assert.equal(trapCalled, false);

  const symbolField = { ...template(), [Symbol("hidden")]: "value" };
  assert.throws(() => normalizeCommunicationTemplate(symbolField), BadRequestException);
  const hiddenField = template();
  Object.defineProperty(hiddenField, "internal", { value: "secret", enumerable: false });
  assert.throws(() => normalizeCommunicationTemplate(hiddenField), BadRequestException);
  const inherited = Object.assign(Object.create({ inherited: true }), template());
  assert.throws(() => normalizeCommunicationTemplate(inherited), BadRequestException);
});

test("normalization rejects sparse, accessor-backed, decorated and proxied variable arrays", () => {
  const sparse = ["studentName", "examDate"];
  delete sparse[1];
  assert.throws(() => normalizeCommunicationTemplate(template({ variables: sparse })), BadRequestException);

  const accessor = ["studentName", "examDate"];
  Object.defineProperty(accessor, "1", {
    enumerable: true, configurable: true, get() { throw new Error("getter executed"); }
  });
  assert.throws(() => normalizeCommunicationTemplate(template({ variables: accessor })), BadRequestException);

  const decorated = ["studentName", "examDate"];
  decorated.extra = "not-allowed";
  assert.throws(() => normalizeCommunicationTemplate(template({ variables: decorated })), BadRequestException);

  let trapCalled = false;
  const hostile = new Proxy(["studentName", "examDate"], {
    ownKeys() { trapCalled = true; throw new Error("hostile array reflection"); }
  });
  assert.throws(() => normalizeCommunicationTemplate(template({ variables: hostile })), BadRequestException);
  assert.equal(trapCalled, false);
});


test("rendering revalidates forged template records and never evaluates template accessors or proxy traps", () => {
  const valid = normalizeCommunicationTemplate(template());
  let getterCalled = false;
  const accessor = { ...valid };
  Object.defineProperty(accessor, "subject", {
    enumerable: true, get() { getterCalled = true; return "unexpected"; }
  });
  assert.throws(() => renderCommunicationTemplate(accessor, {
    studentName: "Amina", examDate: "today"
  }), BadRequestException);
  assert.equal(getterCalled, false);

  let trapCalled = false;
  const hostile = new Proxy(valid, {
    ownKeys() { trapCalled = true; throw new Error("hostile template reflection"); }
  });
  assert.throws(() => renderCommunicationTemplate(hostile, {
    studentName: "Amina", examDate: "today"
  }), BadRequestException);
  assert.equal(trapCalled, false);

  assert.throws(() => renderCommunicationTemplate({
    ...valid, variables: ["studentName", "studentName"]
  }, { studentName: "Amina", examDate: "today" }), BadRequestException);
});
