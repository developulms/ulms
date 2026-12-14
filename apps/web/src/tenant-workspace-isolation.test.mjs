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
