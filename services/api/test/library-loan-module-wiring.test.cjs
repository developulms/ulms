const test=require("node:test");
const assert=require("node:assert/strict");
const {readFile}=require("node:fs/promises");
const path=require("node:path");
const root=path.join(__dirname,"../src");
test("library circulation service and controller are registered with tenant, authorization and outbox foundations",async()=>{
 const [moduleSource,app,controller,service,types]=await Promise.all([
  readFile(path.join(root,"library/library.module.ts"),"utf8"),
  readFile(path.join(root,"app.module.ts"),"utf8"),
  readFile(path.join(root,"library/library-loan.controller.ts"),"utf8"),
  readFile(path.join(root,"library/library-loan.service.ts"),"utf8"),
  readFile(path.join(root,"library/library-loan.types.ts"),"utf8")
 ]);
 assert.match(app,/LibraryModule/);
 assert.match(moduleSource,/LibraryLoanController/);
 assert.match(moduleSource,/LibraryLoanService/);
 assert.match(controller,/library\/loans/);
 assert.match(controller,/library\.loan\.checkout/);
 assert.match(controller,/library\.loan\.read/);
 assert.match(service,/TenantMongoCollectionFactory/);
 assert.match(service,/withTransaction/);
 assert.match(service,/library\.loan\.checked-out/);
 assert.match(service,/library\.loan\.renewed/);
 assert.match(service,/library\.loan\.returned/);
 assert.match(service,/MAX_RENEWALS = 2/);
 assert.match(service,/borrowerSubjectId: context\.subjectId/);
 assert.match(types,/renewalCount: number/);
});
test("library loan migration uses strict validation and unique active-item indexes",async()=>{
 const [migration,registry]=await Promise.all([
  readFile(path.join(root,"database/migrations/0063-library-loans.ts"),"utf8"),
  readFile(path.join(root,"database/migrations/registry.ts"),"utf8")
 ]);
 assert.match(migration,/version: "0063"/);
 assert.match(migration,/validationLevel: "strict"/);
 assert.match(migration,/validationAction: "error"/);
 assert.match(migration,/isDeepStrictEqual/);
 assert.match(migration,/uq_library_loan_active_catalog_item/);
 assert.match(migration,/partialFilterExpression: \{ status: "active" \}/);
 assert.match(registry,/libraryDigitalResourcesMigration, libraryLoansMigration/);
});
