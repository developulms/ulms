const test = require("node:test");
const assert = require("node:assert/strict");
const { PATH_METADATA, METHOD_METADATA } = require("@nestjs/common/constants");
const { RequestMethod } = require("@nestjs/common/enums");
const { ACCESS_REQUIREMENTS } = require("../dist/authorization/require-access.decorator");
const { AcademicCalendarPolicyController } = require("../dist/academic/policies/academic-calendar-policy.controller");

test("policy retirement is exposed as a permission-guarded POST route", async () => {
  const calls = [];
  const service = {
    retire: async (...args) => {
      calls.push(args);
      return { _id: "policy-1", status: "retired" };
    }
  };
  const controller = new AcademicCalendarPolicyController(service);
  const route = AcademicCalendarPolicyController.prototype.retire;

  assert.equal(Reflect.getMetadata(PATH_METADATA, route), ":policyId/retire");
  assert.equal(Reflect.getMetadata(METHOD_METADATA, route), RequestMethod.POST);
  assert.deepEqual(Reflect.getMetadata(ACCESS_REQUIREMENTS, route), {
    permissions: ["academic.calendar.policy.retire"]
  });

  const input = {
    reason: "The institution approved a replacement policy version.",
    expectedUpdatedAt: "2026-12-10T12:00:00.000Z"
  };
  const result = await controller.retire("policy-1", input);
  assert.deepEqual(result, { _id: "policy-1", status: "retired" });
  assert.deepEqual(calls, [["policy-1", input.reason, input.expectedUpdatedAt]]);
});
