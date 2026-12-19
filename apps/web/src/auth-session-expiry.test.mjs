import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
const authClient = await readFile(new URL("./auth-client.ts", import.meta.url), "utf8");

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

test("remote session invalidation subscribes to cross-tab storage events", () => {
  assert.match(source, /subscribeToSessionInvalidation\(\(\)=>\{/);
  assert.match(source, /window\.dispatchEvent\(new Event\("ulms:session-expired"\)\)/);
});

test("session-expiry cleanup does not rebroadcast remote invalidation", () => {
  assert.match(source, /void signOut\(false\)\.finally/);
});

test("OIDC token expiry proactively clears the session and broadcasts to other tabs", () => {
  assert.match(authClient, /expiryTimer = window\.setTimeout/);
  assert.match(authClient, /if \(!accessToken \|\| expiresAt !== tokenExpiresAt\) return/);
  assert.match(authClient, /clearSession\(\)[\s\S]*?announceSessionInvalidation\(\)[\s\S]*?ulms:session-expired/);
});

test("clearing a session cancels its pending expiry timer", () => {
  assert.match(authClient, /export function clearSession\(\): void \{[\s\S]*?window\.clearTimeout\(expiryTimer\)/);
  assert.match(authClient, /expiryTimer = null/);
});
