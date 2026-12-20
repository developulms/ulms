import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const app=await readFile(new URL("./App.tsx",import.meta.url),"utf8");
const workspace=await readFile(new URL("./LibraryCirculationWorkspace.tsx",import.meta.url),"utf8");
test("library circulation is mounted beside the catalog and digital resources workspaces",()=>{
 assert.match(app,/import LibraryCirculationWorkspace from "\.\/LibraryCirculationWorkspace"/);
 assert.match(app,/view==="library"\?<[\s\S]*?LibraryCatalogWorkspace[\s\S]*?LibraryDigitalResourcesWorkspace[\s\S]*?LibraryCirculationWorkspace/);
});
test("circulation UI uses authenticated loan APIs, validates responses and prevents stale actions",()=>{
 assert.match(workspace,/\/library\/catalog\?limit=100/);
 assert.match(workspace,/\/library\/loans\/me\?limit=100/);
 assert.match(workspace,/\/library\/loans\/checkout/);
 assert.match(workspace,/expectedUpdatedAt:loan\.updatedAt/);
 assert.match(workspace,/renewalCount>=2/);
 assert.match(workspace,/overdue/);
 assert.match(workspace,/ulms:tenant-context-changed/);
 assert.match(workspace,/ulms:session-expired/);
 assert.match(workspace,/No sample loans are displayed/);
});
