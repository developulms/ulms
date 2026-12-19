import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("./App.tsx", import.meta.url), "utf8");

test("expired authenticated API responses clear the local session and active tenant", () => {
  assert.match(source, /classifyAuthFailure\(response\.status\)/);
  assert.match(source, /authFailure==="session-expired"[\s\S]*?clearSession\(\)[\s\S]*?replaceActiveTenantContext\(null\)[\s\S]*?ulms:session-expired/);
});

test("authorization denial preserves the authenticated session", () => {
  assert.match(source, /authFailure==="forbidden"\)throw new Error\("AUTH"\)/);
  assert.doesNotMatch(source, /authFailure==="forbidden"[\s\S]{0,180}clearSession\(\)/);
});

test("session expiry clears authenticated application state and prompts fresh sign-in", () => {
  assert.match(source, /addEventListener\("ulms:session-expired"/);
  assert.match(source, /void signOut\((?:false)?\)\.finally\(\(\)=>setAuthMessage\("Your session expired\. Sign in again to continue\."\)\)/);
});

test("remote session invalidation signs out locally without rebroadcasting", () => {
  assert.match(source, /subscribeToSessionInvalidation\([\s\S]*?signOut\(false\)/);
});
