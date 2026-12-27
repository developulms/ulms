const test = require("node:test");
const assert = require("node:assert/strict");
const { BadRequestException } = require("@nestjs/common");
const { GradebookService } = require("../dist/academic/gradebook.service");

function harness() {
  const calls = { inserts: [], events: [], guards: [] };
  const offering = { _id: "offering-1", tenantId: "tenant-1", status: "active" };
  const offeringCollection = {
    findOne: async () => offering,
    updateOne: async (filter, update, session) => { calls.guards.push({ filter, update, session }); return { modifiedCount: 1 }; }
  };
  const schemes = {
    find: () => ({ sort() { return this; }, limit() { return this; }, toArray: async () => [] }),
    insertOne: async (document, session) => { calls.inserts.push({ document, session }); }
  };
  const service = new GradebookService(
    { withTransaction: async callback => callback({ id: "session-1" }) },
    { require: () => ({ tenantId: "tenant-1", subjectId: "lecturer-1" }) },
    { assertCurrentAllowed: () => undefined },
    { append: async event => { calls.events.push(event); return "outbox-1"; } },
    { forCollection: name => name === "academic_course_offerings" ? offeringCollection : schemes },
    {}
  );
  return { service, calls };
}
const validInput = () => ({
  name: "Standard grading",
  bands: [
    { grade: "F", minimumPercentage: 0, gradePoint: 0 },
    { grade: "A", minimumPercentage: 80, gradePoint: 4 }
  ]
});

test("grading scheme creation snapshots accepted data and persists only validated values", async () => {
  const { service, calls } = harness();
  const result = await service.createGradingScheme("offering-1", validInput());
  assert.equal(result.name, "Standard grading");
  assert.deepEqual(result.bands, [
    { grade: "F", minimumPercentage: 0, gradePoint: 0 },
    { grade: "A", minimumPercentage: 80, gradePoint: 4 }
  ]);
  assert.equal(calls.inserts.length, 1);
  assert.equal(calls.events[0].eventType, "academic.gradebook.grading-scheme.created");
});

test("grading scheme creation rejects Proxy-backed and revoked request records before traps execute", async () => {
  const { service } = harness();
  let traps = 0;
  const hostile = new Proxy(validInput(), {
    getPrototypeOf() { traps++; throw new Error("prototype trap"); },
    ownKeys() { traps++; throw new Error("keys trap"); },
    getOwnPropertyDescriptor() { traps++; throw new Error("descriptor trap"); }
  });
  await assert.rejects(service.createGradingScheme("offering-1", hostile), BadRequestException);
  const revoked = Proxy.revocable(validInput(), {});
  revoked.revoke();
  await assert.rejects(service.createGradingScheme("offering-1", revoked.proxy), BadRequestException);
  assert.equal(traps, 0);
});

test("grading scheme creation rejects hostile band arrays and nested band records", async () => {
  const { service } = harness();
  let traps = 0;
  const hostileBands = new Proxy(validInput().bands, {
    getPrototypeOf() { traps++; throw new Error("prototype trap"); },
    ownKeys() { traps++; throw new Error("keys trap"); }
  });
  await assert.rejects(service.createGradingScheme("offering-1", { name: "Standard", bands: hostileBands }), BadRequestException);
  const revoked = Proxy.revocable([], {});
  revoked.revoke();
  await assert.rejects(service.createGradingScheme("offering-1", { name: "Standard", bands: revoked.proxy }), BadRequestException);
  const hostileBand = new Proxy({ grade: "F", minimumPercentage: 0, gradePoint: 0 }, {
    ownKeys() { traps++; throw new Error("nested keys trap"); }
  });
  await assert.rejects(service.createGradingScheme("offering-1", {
    name: "Standard",
    bands: [hostileBand, { grade: "A", minimumPercentage: 80, gradePoint: 4 }]
  }), BadRequestException);
  assert.equal(traps, 0);
});

test("grading scheme creation rejects getters, symbols, hidden fields, sparse and decorated band arrays", async () => {
  const { service } = harness();
  let getters = 0;
  const getterInput = validInput();
  Object.defineProperty(getterInput, "name", { enumerable: true, get() { getters++; return "Standard"; } });
  await assert.rejects(service.createGradingScheme("offering-1", getterInput), BadRequestException);

  const symbolInput = validInput();
  symbolInput[Symbol("extra")] = true;
  await assert.rejects(service.createGradingScheme("offering-1", symbolInput), BadRequestException);

  const hiddenBand = { grade: "F", minimumPercentage: 0, gradePoint: 0 };
  Object.defineProperty(hiddenBand, "hidden", { value: true, enumerable: false });
  await assert.rejects(service.createGradingScheme("offering-1", {
    name: "Standard", bands: [hiddenBand, { grade: "A", minimumPercentage: 80, gradePoint: 4 }]
  }), BadRequestException);

  const sparse = [];
  sparse[1] = { grade: "A", minimumPercentage: 80, gradePoint: 4 };
  await assert.rejects(service.createGradingScheme("offering-1", { name: "Standard", bands: sparse }), BadRequestException);

  const decorated = validInput().bands;
  decorated.extra = true;
  await assert.rejects(service.createGradingScheme("offering-1", { name: "Standard", bands: decorated }), BadRequestException);
  assert.equal(getters, 0);
});
