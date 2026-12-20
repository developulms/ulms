import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("academic term dependency workspace is remounted when the active tenant changes", async () => {
  const source = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  assert.match(
    source,
    /<AcademicTermDependenciesWorkspace key=\{\(activeTenant\|\|"no-active-tenant"\)\+":"\+termDependencyTarget\.calendarId\+":"\+termDependencyTarget\.termCode\}/
  );
});

test("active tenant changes publish one context invalidation from the auth client", async () => {
  const appSource = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  const authSource = await readFile(new URL("./auth-client.ts", import.meta.url), "utf8");
  const replacement = appSource.match(/function replaceActiveTenantContext[\s\S]*?(?=async function request)/)?.[0];
  assert.ok(replacement, "tenant context replacement helper must exist");
  assert.doesNotMatch(replacement, /ulms:tenant-context-changed/);
  assert.match(
    authSource,
    /if \(changed && typeof window !== "undefined"\)\s*\{\s*window\.dispatchEvent\(new Event\("ulms:tenant-context-changed"\)\);/
  );
});


test("authenticated application shell binds approved offline cache cleanup to verified tenant and subject context", async () => {
  const source = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  const authSource = await readFile(new URL("./auth-client.ts", import.meta.url), "utf8");
  assert.match(source, /bindScopedOfflineCacheLifecycle, createIndexedDbOfflineStorage, createScopedOfflineCache/);
  assert.match(source, /setActiveSubjectId\(session\.subjectId\)/);
  assert.match(source, /getScope:\(\)=>\{const tenantId=getActiveTenantId\(\);return tenantId\?\{tenantId,subjectId:activeSubjectId\}:null;\}/);
  assert.match(source, /setActiveSubjectId\(null\)/);
  assert.match(authSource, /ulms:tenant-context-changed/);
  assert.match(source, /ulms:session-expired/);
  assert.match(source, /OFFLINE CACHE CLEANUP NEEDS ATTENTION/);
});
