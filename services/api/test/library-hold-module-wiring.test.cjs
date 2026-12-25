const test=require("node:test");
const assert=require("node:assert/strict");
const {readFile}=require("node:fs/promises");
const path=require("node:path");
const root=path.join(__dirname,"../src");
test("library holds are wired into the existing circulation module and loan lifecycle",async()=>{
 const [moduleSource,app,controller,service,loanService]=await Promise.all([
  readFile(path.join(root,"library/library.module.ts"),"utf8"),
  readFile(path.join(root,"app.module.ts"),"utf8"),
  readFile(path.join(root,"library/library-hold.controller.ts"),"utf8"),
  readFile(path.join(root,"library/library-hold.service.ts"),"utf8"),
  readFile(path.join(root,"library/library-loan.service.ts"),"utf8")
 ]);
 assert.match(app,/LibraryModule/);
 assert.match(moduleSource,/LibraryHoldController/);
 assert.match(moduleSource,/LibraryHoldService/);
 assert.match(controller,/library\/holds/);
 assert.match(controller,/library\.hold\.read/);
 assert.match(controller,/library\.hold\.create/);
 assert.match(controller,/library\.hold\.cancel/);
 assert.match(service,/TenantMongoCollectionFactory/);
 assert.match(service,/withTransaction/);
 assert.match(service,/library\.hold\.placed/);
 assert.match(service,/library\.hold\.ready/);
 assert.match(service,/library\.hold\.expired/);
 assert.match(service,/library\.hold\.fulfilled/);
 assert.match(loanService,/fulfillReadyForBorrower/);
 assert.match(loanService,/promoteNextForItem/);
});
test("library holds migration is strict, depends on loan foundation and protects active queues",async()=>{
 const [migration,registry]=await Promise.all([
  readFile(path.join(root,"database/migrations/0064-library-holds.ts"),"utf8"),
  readFile(path.join(root,"database/migrations/registry.ts"),"utf8")
 ]);
 assert.match(migration,/version: "0064"/);
 assert.match(migration,/validationLevel: "strict"/);
 assert.match(migration,/validationAction: "error"/);
 assert.match(migration,/isDeepStrictEqual/);
 assert.match(migration,/uq_library_hold_active_borrower_item/);
 assert.match(migration,/uq_library_hold_ready_item/);
 assert.match(migration,/uq_library_hold_item_queue_sequence/);
 assert.match(migration,/partialFilterExpression: \{ active: true \}/);
 assert.match(registry,/libraryLoansMigration, libraryHoldsMigration/);
});
