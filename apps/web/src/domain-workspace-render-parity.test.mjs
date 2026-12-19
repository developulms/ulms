import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const root = fileURLToPath(new URL("..", import.meta.url));
const domainViews = [
  "courses", "enrolment", "learning", "assessment", "students", "staff", "records",
  "finance", "library", "communications", "tenant", "integrations", "settings",
  "mywork", "studentPortal", "facultyPortal", "academicAdmin", "universityManagement",
  "platformOperations", "developer", "devices", "policies", "audit", "identityAccess",
  "tenantLifecycle", "admissions", "academicStructure", "learningContent",
  "timetableAttendance", "notifications", "research", "quality", "facilities",
  "reporting", "search", "recordsManagement", "hosting", "aiGateway", "agents",
  "marketplace", "partners", "billing", "studentServices"
];

test("every generic domain workspace clearly identifies itself as an unconnected implementation gap", async () => {
  const vite = await createServer({
    configFile: fileURLToPath(new URL("../vite.config.ts", import.meta.url)),
    root,
    appType: "custom",
    server: { middlewareMode: true },
  });

  try {
    const domain = await vite.ssrLoadModule("/src/DomainWorkspace.tsx");
    assert.equal(new Set(domainViews).size, domainViews.length, "workspace view inventory must not contain duplicates");

    for (const view of domainViews) {
      const markup = renderToStaticMarkup(
        React.createElement(domain.default, { view, onNavigate: () => {} })
      );
      assert.match(markup, /INTEGRATION REQUIRED/, `${view} must render a workspace header`);
      assert.match(markup, /Not connected · unavailable for transactions/, `${view} must disclose API readiness`);
      assert.match(markup, /Modules in scope/, `${view} must expose its catalogue scope`);
      assert.match(markup, /Record types in scope/, `${view} must identify intended record categories`);
      assert.match(markup, /API pending/, `${view} must not present planned records as live`);
      assert.match(markup, /Intended institutional records for this workspace; live records are not loaded here\./, `${view} must not imply static scope labels are API data`);
      assert.match(markup, /No sample records are shown/, `${view} must not fabricate institutional records`);
    }
  } finally {
    await vite.close();
  }
});

test("domain workspace inventory remains synchronized with the declared DomainView union", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("./DomainWorkspace.tsx", import.meta.url), "utf8");
  const declaration = source.match(/type DomainView = ([^;]+);/);
  assert.ok(declaration, "DomainView union must be declared");
  const declared = [...declaration[1].matchAll(/"([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual([...domainViews].sort(), [...declared].sort(),
    "the exhaustive SSR inventory must be updated whenever DomainView changes");
});

test("selected roadmap modules never use a success badge before acceptance is verified", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("./DomainWorkspace.tsx", import.meta.url), "utf8");
  assert.match(source, /<Pill tone="amber">Roadmap: \{selected\.status\} · acceptance pending<\/Pill>/);
  assert.doesNotMatch(source, /tone=\{selected\.status===["\x27]In progress["\x27]/);
});
