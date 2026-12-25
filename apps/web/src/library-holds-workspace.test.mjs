import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const app=await readFile(new URL("./App.tsx",import.meta.url),"utf8");
const workspace=await readFile(new URL("./LibraryHoldsWorkspace.tsx",import.meta.url),"utf8");
test("library holds workspace is mounted beside catalog, digital resources and circulation",()=>{
 assert.match(app,/import LibraryHoldsWorkspace from "\.\/LibraryHoldsWorkspace"/);
 assert.match(app,/view==="library"\?<[\s\S]*?LibraryCirculationWorkspace[\s\S]*?LibraryHoldsWorkspace/);
});
test("holds UI uses authenticated tenant APIs, validates responses and supports cancellation",()=>{
 assert.match(workspace,/\/library\/catalog\?limit=100/);
 assert.match(workspace,/\/library\/holds\/me\?limit=100/);
 assert.match(workspace,/request\("\/library\/holds"/);
 assert.match(workspace,/result\.status!=="cancelled"/);
 assert.match(workspace,/\/cancel/);
 assert.match(workspace,/ulms:tenant-context-changed/);
 assert.match(workspace,/ulms:session-expired/);
 assert.match(workspace,/No sample holds are displayed/);
});
