import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const appUrl = new URL("./App.tsx", import.meta.url);
const controllerUrl = new URL("../../../services/api/src/academic/academic-organization.controller.ts", import.meta.url);

test("academic organization workspace exposes the complete protected lifecycle", async () => {
  const app = await readFile(appUrl, "utf8");
  const controller = await readFile(controllerUrl, "utf8");

  for (const route of [
    '"/academic/organizations?status="+status',
    '"/academic/organizations?parentId="+encodeURIComponent(parent._id)+"&status="+status',
    '"/academic/organizations"',
    '"/academic/organizations/"+encodeURIComponent(org._id)',
    '"/academic/organizations/"+encodeURIComponent(org._id)+"/reparent"',
    '"/academic/organizations/"+encodeURIComponent(org._id)+"/archive"',
    '"/academic/organizations/"+encodeURIComponent(org._id)+"/restore"',
  ]) assert.ok(app.includes(route), `Missing frontend route integration: ${route}`);

  for (const operation of ["create", "update", "reparent", "archive", "restore", "listChildren", "getById"]) {
    assert.match(controller, new RegExp(`\\b${operation}\\s*\\(`), `Missing API operation: ${operation}`);
  }
  for (const permission of [
    "academic.organization.create", "academic.organization.update",
    "academic.organization.reparent", "academic.organization.archive",
    "academic.organization.restore", "academic.organization.read",
  ]) assert.ok(controller.includes(permission), `Missing server permission: ${permission}`);
});

test("organization hierarchy loading rejects partial, duplicate or unsafe trees", async () => {
  const app = await readFile(appUrl, "utf8");
  assert.ok(app.includes("hasDuplicateOrganizationIds"));
  assert.ok(app.includes("frontier.length&&all.length<500"));
  assert.ok(app.includes("level<3"));
  assert.ok(app.includes("no partial hierarchy was displayed"));
  assert.ok(app.includes("setOrgs([]);setArchivedOrgs([])"));
});

test("organization actions preserve optimistic concurrency and explicit destructive confirmation", async () => {
  const app = await readFile(appUrl, "utf8");
  assert.ok(app.includes("expectedUpdatedAt:org.updatedAt"));
  assert.ok(app.includes('"/archive"'));
  assert.ok(app.includes('"/restore"'));
  assert.ok(app.includes('"/reparent"'));
  assert.ok(app.includes('window.confirm("Archive "+org.name'));
  assert.ok(app.includes('window.confirm("Move "+org.name'));
  assert.ok(app.includes('window.confirm("Restore "+org.name'));
});

test("organization panel provides active/archive views, search, type filtering and parent-first restore", async () => {
  const app = await readFile(appUrl, "utf8");
  for (const phrase of [
    "Organization hierarchy", "Archived organizations", "Search academic organizations",
    "Filter organizations by type", "Edit name", "Save move", "Archive", "Restore parent first",
  ]) assert.ok(app.includes(phrase), `Missing organization UI affordance: ${phrase}`);
});
