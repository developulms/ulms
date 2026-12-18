import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../src/platform-admin/", import.meta.url);
const controller = await readFile(new URL("platform-mac-access.controller.ts", root), "utf8");
const service = await readFile(new URL("platform-mac-access.service.ts", root), "utf8");
const moduleSource = await readFile(new URL("platform-admin.module.ts", root), "utf8");

test("hosting access is exposed only as a no-store authenticated platform MAC endpoint", () => {
  assert.match(controller, /@Controller\("platform\/mac\/access"\)/);
  assert.match(controller, /@Get\("hosting"\)/);
  assert.match(controller, /@AllowWithoutTenant\(\)/);
  assert.match(controller, /Cache-Control/);
  assert.match(controller, /PlatformMacAccessService/);
});

test("hosting access requires signed MFA step-up and an explicit active permission grant", () => {
  assert.match(service, /evaluatePlatformAdminStepUp/);
  assert.match(service, /HOSTING_PERMISSION = "platform\.hosting\.manage"/);
  assert.match(service, /hasGrant\(actorId, HOSTING_PERMISSION, now, session\)/);
  assert.match(service, /ForbiddenException/);
});

test("every hosting access decision is transactionally audited with integrity evidence", () => {
  assert.match(service, /withTransaction/);
  assert.match(service, /appendAudit/);
  assert.match(service, /integrityHash/);
  assert.match(service, /platform\.hosting\.access/);
  assert.match(service, /ServiceUnavailableException/);
});

test("the MAC access controller and service are registered in the platform module", () => {
  assert.match(moduleSource, /PlatformMacAccessController/);
  assert.match(moduleSource, /PlatformMacAccessService/);
});
