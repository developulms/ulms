const test = require("node:test");
const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const path = require("node:path");
const root = path.join(__dirname, "../src");

test("versioned fee schedules are wired to academic term dependencies and migration 0064", async () => {
  const [app, financeModule, financeController, financeService, academicModule, migration, registry] = await Promise.all([
    readFile(path.join(root, "app.module.ts"), "utf8"),
    readFile(path.join(root, "finance/finance.module.ts"), "utf8"),
    readFile(path.join(root, "finance/finance.controller.ts"), "utf8"),
    readFile(path.join(root, "finance/finance.service.ts"), "utf8"),
    readFile(path.join(root, "academic/academic.module.ts"), "utf8"),
    readFile(path.join(root, "database/migrations/0064-finance-fee-schedules.ts"), "utf8"),
    readFile(path.join(root, "database/migrations/registry.ts"), "utf8")
  ]);
  assert.match(app, /FinanceModule/);
  assert.match(financeModule, /AcademicModule/);
  assert.match(financeModule, /OutboxModule/);
  assert.match(financeController, /Controller\("finance\/fee-schedules"\)/);
  assert.match(financeController, /finance\.fee-schedule\.publish/);
  assert.match(financeController, /finance\.fee-schedule\.retire/);
  assert.match(financeController, /:scheduleId\/audit/);
  assert.match(financeService, /advanceScopeGuard/);
  assert.match(financeService, /assertRecentMfa/);
  assert.match(financeService, /listAudit/);
  assert.match(migration, /finance_fee_schedule_audit/);
  assert.match(financeService, /termDependencies\.register/);
  assert.match(financeService, /releaseIfRegistered/);
  assert.match(financeService, /scopeKey/);
  assert.match(academicModule, /AcademicTermDependencyService/);
  assert.match(migration, /version: "0064"/);
  assert.match(migration, /validationLevel: "strict"/);
  assert.match(migration, /uq_finance_fee_schedule_version/);
  assert.match(migration, /ix_finance_fee_schedule_currency_overlap/);
  assert.match(registry, /financeFeeSchedulesMigration/);
});
