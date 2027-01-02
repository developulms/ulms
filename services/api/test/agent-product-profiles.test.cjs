const test = require("node:test");
const assert = require("node:assert/strict");
const {
  AGENT_PRODUCT_PROFILE_IDS,
  getAgentProductProfile,
  isAgentProductProfileId,
  listAgentProductProfiles,
  listAgentProductCapabilities
} = require("../dist/agent/agent-product-profiles");

const EXPECTED = {
  lecturer: "Autonomous ULMS Lecturer",
  curriculum: "AI Curriculum & Discovery",
  assessment: "AI Exams & Assessment",
  admissions: "AI Admissions",
  matching: "AI Programme Matching",
  essay: "AI Essay Coach",
  career: "AI Career Intelligence",
  support: "AI Student Support",
  research: "AI Research Intelligence",
  institutional: "AI Institutional Intelligence"
};

const READ_ONLY_TOOL_IDS = new Set([
  "academic.courses.list", "academic.calendars.list", "academic.curricula.list", "academic.programmes.list",
  "academic.course-offerings.list", "academic.organizations.list",
  "academic.gradebook.assessments.list", "admissions.intakes.list",
  "academic.enrollments.mine.list", "learning.assignments.list",
  "learning.assignments.mine.list", "learning.submissions.list", "library.catalog.search"
]);

test("the server registers exactly the ten approved ULMS AI product profiles", () => {
  assert.deepEqual([...AGENT_PRODUCT_PROFILE_IDS], Object.keys(EXPECTED));
  const profiles = listAgentProductProfiles();
  assert.equal(profiles.length, 10);
  assert.deepEqual(profiles.map(profile => profile.id), [...AGENT_PRODUCT_PROFILE_IDS]);
  for (const [id, title] of Object.entries(EXPECTED)) {
    assert.equal(isAgentProductProfileId(id), true);
    assert.equal(getAgentProductProfile(id).title, title);
  }
  assert.equal(isAgentProductProfileId("unknown-product"), false);
  assert.equal(getAgentProductProfile("unknown-product"), undefined);
  assert.equal(isAgentProductProfileId({ id: "lecturer" }), false);
});

test("every specialist prompt retrieves authorized tenant context before requesting pasted institutional records", () => {
  for (const profile of listAgentProductProfiles()) {
    for (const phrase of [
      "first call the relevant available tools",
      "authorized tenant-scoped context",
      "Ask only for information those tools cannot supply",
      "Cite tool-returned records accurately",
      "explicitly disclose unavailable tools or records"
    ]) {
      assert.ok(profile.systemPrompt.toLowerCase().includes(phrase.toLowerCase()),
        profile.id + " is missing server-side tool-first instruction: " + phrase);
    }
  }
});

test("each product has a distinct specialist prompt and explicit read-only tool allowlist", () => {
  const profiles = listAgentProductProfiles();
  const prompts = new Set();
  for (const profile of profiles) {
    assert.ok(profile.systemPrompt.length >= 300, profile.id + " needs a substantive specialist prompt");
    assert.ok(profile.systemPrompt.length <= 8000, profile.id + " prompt exceeds the supported review size");
    assert.ok(!prompts.has(profile.systemPrompt), profile.id + " must not reuse a generic product prompt");
    prompts.add(profile.systemPrompt);
    assert.ok(Array.isArray(profile.allowedToolIds), profile.id + " needs an explicit tool allowlist");
    assert.ok(profile.allowedToolIds.length > 0, profile.id + " needs an explicit tool grant");
    assert.equal(new Set(profile.allowedToolIds).size, profile.allowedToolIds.length, profile.id + " has duplicate tool grants");
    for (const toolId of profile.allowedToolIds) {
      assert.ok(READ_ONLY_TOOL_IDS.has(toolId), profile.id + " grants an unreviewed or mutating tool: " + toolId);
    }
  }
});

test("high-impact institutional decisions remain outside autonomous product authority", () => {
  const requiredBoundaries = {
    lecturer: ["Never publish or modify curriculum", "All outputs are drafts"],
    curriculum: ["Never create, revise, approve or publish"],
    assessment: ["Never reveal confidential live examination content", "assign or change official grades"],
    admissions: ["Never decide admission", "Admissions decisions remain with authorized officers"],
    matching: ["Do not infer protected traits", "do not make an institutional admissions decision"],
    essay: ["Preserve the learner's authorship", "Never fabricate sources"],
    career: ["Do not promise employment", "make high-impact hiring decisions"],
    support: ["Do not diagnose", "human adviser"],
    research: ["Never invent papers", "ethics"],
    institutional: ["Do not fabricate institutional metrics", "Do not execute governance"]
  };
  for (const [id, phrases] of Object.entries(requiredBoundaries)) {
    const prompt = getAgentProductProfile(id).systemPrompt;
    for (const phrase of phrases) {
      assert.ok(prompt.toLowerCase().includes(phrase.toLowerCase()), id + " is missing governance boundary: " + phrase);
    }
  }
});

test("learner-facing products cannot read other students' submissions or staff gradebook tools", () => {
  for (const id of ["matching", "career", "support", "essay"]) {
    const profile = getAgentProductProfile(id);
    assert.ok(!profile.allowedToolIds.includes("learning.submissions.list"), id + " must not read other students' submissions");
    assert.ok(!profile.allowedToolIds.includes("academic.gradebook.assessments.list"), id + " must not receive gradebook staff tools");
  }
  assert.ok(getAgentProductProfile("support").allowedToolIds.includes("learning.assignments.mine.list"));
});


test("every specialist product grant resolves to a registered worker-executable tool", () => {
  const { AgentWorkerToolExecutorService } = require("../dist/agent/agent-worker-tool-executor.service");
  // definitions() is intentionally pure; no database, identity or worker service
  // is needed to verify that the product registry and execution registry agree.
  const executor = new AgentWorkerToolExecutorService();
  const executableIds = new Set(executor.definitions().map(item => item.function.name));
  for (const profile of listAgentProductProfiles()) {
    for (const toolId of profile.allowedToolIds) {
      assert.ok(executableIds.has(toolId),
        profile.id + " grants " + toolId + " but the worker executor does not register it");
    }
  }
});


test("the frontend exposes exactly the same specialist product IDs as the server registry", () => {
  const { readFileSync } = require("node:fs");
  const { resolve } = require("node:path");
  const frontendPath = resolve(__dirname, "../../../apps/web/src/AIEducationProductsWorkspace.tsx");
  const frontend = readFileSync(frontendPath, "utf8");
  const registeredIds = [...AGENT_PRODUCT_PROFILE_IDS];
  for (const id of registeredIds) {
    assert.equal(frontend.split(`id: "${id}"`).length - 1, 1,
      "the frontend must expose exactly one workspace for server product " + id);
  }
  const frontendProductIds = [...frontend.matchAll(/\bid: "([a-z]+)", name:/g)].map(match => match[1]);
  assert.deepEqual(frontendProductIds, registeredIds,
    "frontend and backend specialist product registries must remain in the same order");
});

test("product capability discovery exposes only product identity and server-authorized tool IDs", () => {
  const capabilities = listAgentProductCapabilities();
  assert.equal(capabilities.length, 10);
  for (const item of capabilities) {
    assert.ok(AGENT_PRODUCT_PROFILE_IDS.includes(item.id));
    assert.equal(typeof item.title, "string");
    assert.ok(item.allowedToolIds.length > 0);
    assert.equal(new Set(item.allowedToolIds).size, item.allowedToolIds.length);
    assert.deepEqual(Object.keys(item).sort(), ["allowedToolIds", "id", "title"]);
    assert.ok(item.allowedToolIds.every(toolId => READ_ONLY_TOOL_IDS.has(toolId)));
  }
});
