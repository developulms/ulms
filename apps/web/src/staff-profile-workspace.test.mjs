import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
test("staff profile workspace is wired to tenant-scoped API and does not claim directory coverage", async()=>{
 const source=await readFile(new URL("./StaffProfileWorkspace.tsx",import.meta.url),"utf8");
 assert.match(source,/\/people\/staff\/"\s*\+\s*encodeURIComponent\(id\)\s*\+\s*"\/profile"/);
 assert.match(source,/getActiveTenantId\(\)/);
 assert.match(source,/expectedVersion:profile\.version/);
 assert.match(source,/directory search and employment lifecycle workflows are not yet available/);
 const app=await readFile(new URL("./App.tsx",import.meta.url),"utf8");
 assert.match(app,/view==="staff"\?<><Heading view=\{view\}\/><StaffProfileWorkspace/);
});
