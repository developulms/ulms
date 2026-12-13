import test from "node:test";
import assert from "node:assert/strict";
import { validateIssuerUrl, validateRedirectUri, validateOidcScope } from "./oidc-configuration.mjs";

test("accepts HTTPS issuer URLs and localhost development issuers", () => {
  assert.equal(validateIssuerUrl("https://identity.example.test/realms/university"), "https://identity.example.test/realms/university");
  assert.equal(validateIssuerUrl("http://localhost:8080/issuer"), "http://localhost:8080/issuer");
});

test("rejects insecure, credential-bearing, query and fragment issuer URLs", () => {
  for (const issuer of [
    "http://identity.example.test",
    "https://user:password@identity.example.test",
    "https://identity.example.test?tenant=unsafe",
    "https://identity.example.test#fragment",
    " https://identity.example.test",
    ""
  ]) assert.throws(() => validateIssuerUrl(issuer));
});

test("accepts same-origin HTTPS redirect URIs, including application callback paths", () => {
  assert.equal(
    validateRedirectUri("https://ulms.example.test/auth/callback", "https://ulms.example.test"),
    "https://ulms.example.test/auth/callback"
  );
  assert.equal(
    validateRedirectUri("http://localhost:5173/callback", "http://localhost:5173"),
    "http://localhost:5173/callback"
  );
});

test("rejects cross-origin, insecure, credential-bearing and fragment redirect URIs", () => {
  for (const redirect of [
    "https://attacker.example/callback",
    "http://ulms.example.test/callback",
    "https://user:password@ulms.example.test/callback",
    "https://ulms.example.test/callback#fragment"
  ]) assert.throws(() => validateRedirectUri(redirect, "https://ulms.example.test"));
});

test("rejects invalid application origins and malformed URLs", () => {
  assert.throws(() => validateRedirectUri("not-a-url", "https://ulms.example.test"));
  assert.throws(() => validateRedirectUri("https://ulms.example.test/callback", "not-a-url"));
});

test("normalizes valid OIDC scope lists and requires the openid scope", () => {
  assert.equal(validateOidcScope("openid   profile email"), "openid profile email");
  assert.equal(validateOidcScope("profile openid"), "profile openid");
});

test("rejects OIDC scope lists without openid or with invalid tokens", () => {
  for (const scope of ["profile email", "", "openid bad\nvalue", "openid invalid\\token"]) {
    assert.throws(() => validateOidcScope(scope));
  }
});

test("production sign-in validates the redirect origin and scope before navigating", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("./auth-client.ts", import.meta.url), "utf8");
  assert.ok(source.includes("validateRedirectUri(url.toString(), window.location.origin)"));
  assert.ok(source.includes("validateOidcScope("));
});
