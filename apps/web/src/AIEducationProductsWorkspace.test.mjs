import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workspace = await readFile(new URL("./AIEducationProductsWorkspace.tsx", import.meta.url), "utf8");

const expectedProducts = [
  ["lecturer", "Autonomous ULMS Lecturer"],
  ["curriculum", "AI Curriculum & Discovery"],
  ["assessment", "AI Exams & Assessment"],
  ["admissions", "AI Admissions"],
  ["matching", "AI Programme Matching"],
  ["essay", "AI Essay Coach"],
  ["career", "AI Career Intelligence"],
  ["support", "AI Student Support"],
  ["research", "AI Research Intelligence"],
  ["institutional", "AI Institutional Intelligence"]
];

test("all ten approved AI education products are present exactly once with distinct product IDs", () => {
  for (const [id, name] of expectedProducts) {
    assert.equal(workspace.split(`id: "${id}"`).length - 1, 1, `expected one product ID for ${name}`);
    assert.equal(workspace.split(`name: "${name}"`).length - 1, 1, `expected one product label for ${name}`);
  }
  assert.match(workspace, /const products: Product\[\] = \[/);
  assert.match(workspace, /visibleProducts\.map\(\(product, index\)/);
});

test("each AI product has a bounded workflow prompt and defined learning or service outcomes", () => {
  const productBlocks = workspace.split(/\n  \{\n    id: "/).slice(1);
  assert.equal(productBlocks.length, 10);
  for (const block of productBlocks) {
    assert.match(block, /summary: "[^"]{20,}"/);
    assert.match(block, /outcomes: \[[^\]]+\]/);
    assert.match(block, /prompt: "Act as [^"]{40,}"/);
  }
  assert.match(workspace, /Review the starter prompt before sending it/);
  assert.match(workspace, /Outputs are assistance, not institutional decisions or published records/);
});

test("all ten product starter prompts request relevant tenant-scoped ULMS evidence before asking users to paste institutional data", () => {
  for (const phrase of [
    "available authenticated, tenant-scoped read-only ULMS tools",
    "cite retrieved institutional records",
    "state clearly when a relevant tool or record is unavailable",
    "current learner's own enrolment context where authorized",
    "institutional library catalogue"
  ]) assert.ok(workspace.toLowerCase().includes(phrase.toLowerCase()), "missing tool-grounding instruction: " + phrase);
  assert.ok(workspace.includes("Act as the Autonomous ULMS Lecturer."));
  assert.ok(!workspace.includes("using only the source material I provide"));
});

test("AI product prompts preserve human governance and prohibit fabricated institutional evidence", () => {
  for (const phrase of [
    "leave approval and curriculum publication to authorized academic reviewers",
    "Do not generate confidential live examination content, assign official grades",
    "Do not infer protected characteristics",
    "make an admission decision",
    "preserve my authorship",
    "do not promise employment outcomes",
    "Do not diagnose",
    "Never invent papers, DOIs, results or ethics approvals",
    "Do not fabricate metrics"
  ]) assert.ok(workspace.toLowerCase().includes(phrase.toLowerCase()), `missing governance boundary: ${phrase}`);
});

test("AI suite discloses server-enforced specialist profiles and remaining connector acceptance work", () => {
  assert.match(workspace, /Specialist instructions and product-specific read-only tool grants are enforced by the server/);
  assert.match(workspace, /dedicated product evaluations and production acceptance remain outstanding/);
});


test("AI education products are reachable from the main application navigation and route", async () => {
  const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  assert.match(app, /import AIEducationProductsWorkspace from "\.\/AIEducationProductsWorkspace"/);
  assert.match(app, /id:"aiEducation",label:"AI education products"/);
  assert.match(app, /view==="aiEducation"[^\n]*<AIEducationProductsWorkspace/);
  assert.match(app, /request=\{request\} stream=\{streamAgentEvents\}/);
});


test("AI product discovery filters names, categories, summaries and outcomes with an accessible empty state", () => {
  assert.match(workspace, /id="ai-product-search"/);
  assert.match(workspace, /type="search"/);
  assert.match(workspace, /value=\{query\} onChange=\{event => setQuery\(event\.target\.value\)\}/);
  assert.match(workspace, /\[product\.name, product\.category, product\.summary, \.\.\.product\.outcomes\]/);
  assert.match(workspace, /Showing \{visibleProducts\.length\} of \{products\.length\} AI products/);
  assert.match(workspace, /No AI products match/);
  assert.match(workspace, /role="status"/);
  assert.match(workspace, /aria-label="Clear AI product search"/);
  assert.ok(workspace.includes('onClick={() => setQuery("")}'));
});


test("AI product discovery reports live provider configuration without claiming runtime or production readiness", () => {
  assert.match(workspace, /request<unknown>\("\/agent\/status"\)/);
  assert.match(workspace, /let latestRequest = 0/);
  assert.ok(workspace.includes("const requestId = ++latestRequest;"));
  assert.match(workspace, /requestId !== latestRequest/);
  assert.match(workspace, /requestId === latestRequest/);
  assert.match(workspace, /setProviderStatusLoading\(false\)/);
  assert.match(workspace, /isProviderStatus\(result\)/);
  assert.match(workspace, /configurationState: "configured" \| "unconfigured" \| "invalid"/);
  assert.match(workspace, /providerStatus\?\.configurationState === "invalid"/);
  assert.match(workspace, /Invalid configuration · check MAC or server runtime configuration/);
  assert.match(workspace, /setProviderStatus\(null\);\s*setProviderStatusError\(/);
  assert.match(workspace, /AI provider configuration/);
  assert.match(workspace, /consecutive failure/);
  assert.match(workspace, /retry in/);
  assert.match(workspace, /recovery probe available/);
  assert.match(workspace, /Checking server configuration/);
  assert.match(workspace, /Not configured · AI execution is unavailable/);
  assert.match(workspace, /Status unavailable:/);
  assert.match(workspace, /does not verify provider reachability, worker health, product connectors or production readiness/);
  assert.match(workspace, /window\.setInterval\(refresh, 15000\)/);
  assert.match(workspace, /window\.clearInterval\(timer\)/);
  assert.match(workspace, /return \(\) => \{ current = false; window\.clearInterval\(timer\); \}/);
});


test("frontend AI product IDs remain in parity with the server-enforced product profile registry", async () => {
  const backend = await readFile(new URL("../../../services/api/src/agent/agent-product-profiles.ts", import.meta.url), "utf8");
  for (const [id] of expectedProducts) {
    assert.match(backend, new RegExp('id: "' + id + '"'));
    assert.match(backend, new RegExp('"' + id + '"'));
  }
  assert.match(backend, /allowedToolIds: \[\.\.\.academicRead/);
  assert.match(backend, /export function getAgentProductProfile/);
});

test("each AI product displays the exact server-authorized read-only tool allowlist", async () => {
  const backend = await readFile(new URL("../../../services/api/src/agent/agent-product-profiles.ts", import.meta.url), "utf8");
  const shared = {
    academicRead: ["academic.courses.list", "academic.calendars.list", "academic.curricula.list", "academic.course-offerings.list", "academic.organizations.list", "academic.programmes.list"],
    learnerRead: ["academic.enrollments.mine.list", "learning.assignments.mine.list"],
    teachingRead: ["academic.gradebook.assessments.list", "learning.assignments.list", "learning.submissions.list"],
    admissionsRead: ["admissions.intakes.list"],
    libraryRead: ["library.catalog.search"]
  };
  const expected = {
    lecturer: [...shared.academicRead, ...shared.teachingRead],
    curriculum: [...shared.academicRead],
    assessment: ["academic.courses.list", "academic.course-offerings.list", "academic.gradebook.assessments.list"],
    admissions: [...shared.academicRead, ...shared.admissionsRead],
    matching: [...shared.academicRead, ...shared.learnerRead],
    essay: ["academic.courses.list", "academic.curricula.list", "learning.assignments.mine.list", "library.catalog.search"],
    career: [...shared.academicRead, ...shared.learnerRead],
    support: ["academic.courses.list", "academic.calendars.list", ...shared.learnerRead],
    research: ["academic.courses.list", "academic.curricula.list", "academic.calendars.list", "academic.organizations.list", "academic.programmes.list", "library.catalog.search"],
    institutional: [...shared.academicRead, ...shared.admissionsRead]
  };
  const frontendBlocks = workspace.split(/\n  \{\n    id: "/).slice(1);
  assert.equal(frontendBlocks.length, 10);
  for (const block of frontendBlocks) {
    const id = block.match(/^([^"]+)/)?.[1];
    assert.ok(id && expected[id], "unknown frontend AI product");
    const match = block.match(/toolIds: \[([^\]]*)\]/);
    assert.ok(match, "missing visible tool scope for " + id);
    const frontendIds = JSON.parse("[" + match[1] + "]");
    assert.deepEqual(frontendIds, expected[id], "frontend tool scope mismatch for " + id);
    const profile = backend.match(new RegExp(id + ': \\{\\s*id: "' + id + '"[\\s\\S]*?allowedToolIds: \\[([^\\]]*)\\]'));
    assert.ok(profile, "missing server tool profile for " + id);
    const serverIds = profile[1].split(",").map(value => value.trim()).filter(Boolean).flatMap(value => {
      const key = value.replace(/^\.\.\./, "");
      if (shared[key]) return shared[key];
      return [JSON.parse(value)];
    });
    assert.deepEqual(frontendIds, serverIds, "frontend/server allowlist drift for " + id);
  }
  assert.match(workspace, /These are the exact read-only tools authorized for this product by the server/);
  assert.match(workspace, /Tools not listed here are not available to this product/);
  assert.match(workspace, /TOOL_LABELS/);
});

test("AI product tool grants are loaded from the server and unavailable capability data is never replaced with a hardcoded display", () => {
  assert.match(workspace, /request<unknown>\("\/agent\/products"\)/);
  assert.match(workspace, /isProductCapabilities\(result\)/);
  assert.match(workspace, /setServerCapabilities\(null\)/);
  assert.match(workspace, /No cached or hardcoded tool list is presented as current/);
  assert.match(workspace, /serverCapabilities\[selected\.id\]/);
});


test("AI product tool grants refresh on demand, on window focus and when the page becomes visible", () => {
  assert.match(workspace, /const \[capabilitiesRevision, setCapabilitiesRevision\] = useState\(0\)/);
  assert.match(workspace, /setCapabilitiesRevision\(value => value \+ 1\)/);
  assert.match(workspace, /Refresh live grants/);
  assert.match(workspace, /window\.setInterval\(refresh, 30000\)/);
  assert.match(workspace, /window\.addEventListener\("focus", refresh\)/);
  assert.match(workspace, /document\.addEventListener\("visibilitychange", refreshWhenVisible\)/);
  assert.match(workspace, /document\.visibilityState === "visible"/);
  assert.match(workspace, /setServerCapabilities\(null\)/);
  assert.match(workspace, /server still rechecks every tool call/);
});
