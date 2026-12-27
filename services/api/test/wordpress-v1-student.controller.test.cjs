const test = require("node:test");
const assert = require("node:assert/strict");
const { WordPressV1StudentController } = require("../dist/integrations/wordpress/v1-student.controller");

test("WordPress student API delegates only self-scoped service operations", async () => {
  const calls = [];
  const controller = new WordPressV1StudentController(
    { getMine: async () => { calls.push("profile"); return { studentId: "self" }; } },
    {
      listMyEnrollments: async () => { calls.push("enrollments"); return { items: [] }; },
      listMyAvailableOfferings: async () => { calls.push("offerings"); return { items: [] }; }
    },
    { listMyStudentReleasedResultHistory: async cursor => { calls.push(["results", cursor]); return { items: [] }; } }
  );

  assert.deepEqual(await controller.getProfile(), { studentId: "self" });
  assert.deepEqual(await controller.listEnrollments(), { items: [] });
  assert.deepEqual(await controller.listAvailableOfferings(), { items: [] });
  assert.deepEqual(await controller.listReleasedResults("cursor-1"), { items: [] });
  assert.deepEqual(calls, ["profile", "enrollments", "offerings", ["results", "cursor-1"]]);
});
