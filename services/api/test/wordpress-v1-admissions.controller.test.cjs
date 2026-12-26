const test = require("node:test");
const assert = require("node:assert/strict");
const { WordPressV1AdmissionsController } = require("../dist/integrations/wordpress/v1-admissions.controller");

test("WordPress admissions API delegates intake and applicant-self operations", async () => {
  const calls = [];
  const controller = new WordPressV1AdmissionsController({
    listIntakes: async input => { calls.push(["intakes", input]); return { items: [] }; },
    listMyApplications: async input => { calls.push(["my-applications", input]); return { items: [] }; },
    submitApplication: async input => { calls.push(["submit", input]); return { status: "submitted" }; }
  });
  assert.deepEqual(await controller.listIntakes("program-1", "open", "10"), { items: [] });
  assert.deepEqual(await controller.listMyApplications("20"), { items: [] });
  const input = {
    intakeId: "intake-1",
    applicantName: "Ada Lovelace",
    contactEmail: "ada@example.edu",
    qualificationCode: "A_LEVEL",
    qualificationScore: 92.5
  };
  assert.deepEqual(await controller.submitApplication(input), { status: "submitted" });
  assert.deepEqual(calls, [
    ["intakes", { programId: "program-1", status: "open", limit: "10" }],
    ["my-applications", { limit: "20" }],
    ["submit", input]
  ]);
});
