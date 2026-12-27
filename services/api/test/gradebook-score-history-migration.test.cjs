const test = require("node:test");
const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const path = require("node:path");

const root = path.join(__dirname, "../src");

test("score history is wired through the gradebook service and permissioned controller", async () => {
  const [service, controller, types] = await Promise.all([
    readFile(path.join(root, "academic/gradebook.service.ts"), "utf8"),
    readFile(path.join(root, "academic/gradebook.controller.ts"), "utf8"),
    readFile(path.join(root, "academic/gradebook.types.ts"), "utf8")
  ]);
  assert.match(service, /academic_grade_assessment_score_history/);
  assert.match(service, /scoreEntryId: saved\._id/);
  assert.match(service, /previousScore: existing\?\.score \?\? null/);
  assert.match(service, /academic\.gradebook\.score\.history\.read/);
  assert.match(service, /academic\.gradebook\.score\.history\.read/);
  assert.match(controller, /entries\/:enrollmentId\/history/);
  assert.match(controller, /academic\.gradebook\.score\.history\.read/);
  assert.match(types, /GradeAssessmentScoreHistoryDocument/);
});

test("score history migration uses the next monotonic version, strict validation and tenant-scoped indexes", async () => {
  const [migration, registry] = await Promise.all([
    readFile(path.join(root, "database/migrations/0066-gradebook-score-history.ts"), "utf8"),
    readFile(path.join(root, "database/migrations/registry.ts"), "utf8")
  ]);
  assert.match(migration, /version: "0066"/);
  assert.match(migration, /additionalProperties: false/);
  assert.match(migration, /validationLevel: "strict"/);
  assert.match(migration, /validationAction: "error"/);
  assert.match(migration, /uq_grade_score_history_tenant_assessment_enrollment_revision/);
  assert.match(migration, /ix_grade_score_history_tenant_offering_assessment_enrollment_time/);
  assert.match(registry, /academicGradebookScoreHistoryMigration/);
  assert.match(registry, /libraryDigitalResourcesMigration[\s\S]*academicGradebookScoreHistoryMigration/);
});
