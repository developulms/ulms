const test = require("node:test");
const assert = require("node:assert/strict");
const { BadRequestException, ForbiddenException } = require("@nestjs/common");
const {
  buildCrossDomainSearchPlan,
  createSearchIndexProjection,
  decideSearchIndexEvent,
  validateSearchCandidates
} = require("../dist/analytics/cross-domain-search-policy");

const now = new Date("2026-12-22T18:00:00.000Z");
const context = (overrides = {}) => ({
  tenantId: "tenant-a",
  subjectId: "subject-1",
  allowedResourceTypes: ["course", "course_offering", "learning_resource", "announcement", "library_resource", "report"],
  allowedClassifications: ["public", "tenant", "internal"],
  ...overrides
});
const publisher = (overrides = {}) => ({
  tenantId: "tenant-a",
  allowedResourceTypes: ["course", "course_offering", "learning_resource", "announcement", "library_resource", "report"],
  allowedClassifications: ["public", "tenant", "internal"],
  ...overrides
});
const projection = (overrides = {}) => ({
  tenantId: "tenant-a",
  resourceType: "course",
  resourceId: "course-101",
  sourceVersion: 4,
  title: "Introduction to Computing",
  summary: "Foundational computing concepts.",
  keywords: ["computing", "programming"],
  classification: "tenant",
  permissionReference: "perm_course_read",
  updatedAt: "2026-12-22T17:00:00.000Z",
  ...overrides
});

test("builds a bounded literal search plan from trusted tenant and IAM context", () => {
  const plan = buildCrossDomainSearchPlan({ query: "  course   design  ", page: 2, pageSize: 10 }, context(), now);
  assert.equal(plan.tenantId, "tenant-a");
  assert.equal(plan.subjectId, "subject-1");
  assert.equal(plan.queryText, "course design");
  assert.equal(plan.queryMode, "literal");
  assert.equal(plan.offset, 10);
  assert.equal(plan.mustApplyTenantFilter, true);
  assert.equal(plan.mustApplyAuthorizationBeforeRanking, true);
  assert.equal(plan.mustReauthorizeAtHydration, true);
  assert.equal(plan.allowUnfilteredFallback, false);
  assert.equal(plan.exposeExactCounts, false);
  assert.equal(Object.isFrozen(plan), true);
  assert.equal(Object.isFrozen(plan.resourceTypes), true);
});

test("never accepts a caller-supplied tenant or subject and denies resource-type escalation", () => {
  assert.throws(() => buildCrossDomainSearchPlan({ query: "course", tenantId: "tenant-b" }, context(), now), BadRequestException);
  assert.throws(() => buildCrossDomainSearchPlan({ query: "course", subjectId: "subject-b" }, context(), now), BadRequestException);
  assert.throws(() => buildCrossDomainSearchPlan({ query: "course", resourceTypes: ["report"] }, context({ allowedResourceTypes: ["course"] }), now), ForbiddenException);
  assert.throws(() => buildCrossDomainSearchPlan({ query: "course", resourceTypes: ["student_record"] }, context(), now), ForbiddenException);
});

test("enforces query length, pagination and bounded sort/filter fields", () => {
  assert.throws(() => buildCrossDomainSearchPlan({ query: " " }, context(), now), BadRequestException);
  assert.throws(() => buildCrossDomainSearchPlan({ query: "x" }, context(), now), BadRequestException);
  assert.throws(() => buildCrossDomainSearchPlan({ query: "course", page: 101 }, context(), now), BadRequestException);
  assert.equal(buildCrossDomainSearchPlan({ query: "course", page: 81, pageSize: 50 }, context(), now).offset, 4000);
  assert.throws(() => buildCrossDomainSearchPlan({ query: "course", page: 82, pageSize: 50 }, context(), now), BadRequestException);
  assert.throws(() => buildCrossDomainSearchPlan({ query: "course", pageSize: 51 }, context(), now), BadRequestException);
  assert.throws(() => buildCrossDomainSearchPlan({ query: "course", sort: "script_score" }, context(), now), BadRequestException);
  assert.throws(() => buildCrossDomainSearchPlan({ query: "course", filters: { tenantId: "tenant-b" } }, context(), now), BadRequestException);
  assert.throws(() => buildCrossDomainSearchPlan({ query: "course", filters: { updatedAfter: "2026-12-21T00:00:00.000Z", updatedBefore: "2025-12-21T00:00:00.000Z" } }, context(), now), BadRequestException);
});

test("creates minimal immutable tenant-bound index projections", () => {
  const item = createSearchIndexProjection(projection(), publisher(), now);
  assert.equal(item.tenantId, "tenant-a");
  assert.equal(item.title, "Introduction to Computing");
  assert.equal(Object.hasOwn(item, "rawEmail"), false);
  assert.throws(() => createSearchIndexProjection(projection({ rawEmail: "not-indexed@example.invalid" }), publisher(), now), BadRequestException);
  assert.equal(Object.isFrozen(item), true);
  assert.equal(Object.isFrozen(item.keywords), true);
});

test("rejects cross-tenant, unregistered, restricted and malformed index projections", () => {
  assert.throws(() => createSearchIndexProjection(projection({ tenantId: "tenant-b" }), publisher(), now), ForbiddenException);
  assert.throws(() => createSearchIndexProjection(projection({ resourceType: "student_record" }), publisher(), now), ForbiddenException);
  assert.throws(() => createSearchIndexProjection(projection({ classification: "confidential" }), publisher(), now), ForbiddenException);
  assert.throws(() => createSearchIndexProjection(projection({ permissionReference: "https://example.invalid" }), publisher(), now), BadRequestException);
  assert.throws(() => createSearchIndexProjection(projection({ title: "  " }), publisher(), now), BadRequestException);
  assert.throws(() => createSearchIndexProjection(projection({ updatedAt: "2026-12-23T00:00:00.000Z" }), publisher(), now), BadRequestException);
});

test("rejects sensitive or duplicate keyword array shapes without running getters", () => {
  assert.throws(() => createSearchIndexProjection(projection({ keywords: ["email@example.invalid"] }), publisher(), now), BadRequestException);
  assert.throws(() => createSearchIndexProjection(projection({ keywords: ["course", "course"] }), publisher(), now), BadRequestException);
  const sparse = []; sparse.length = 1;
  assert.throws(() => createSearchIndexProjection(projection({ keywords: sparse }), publisher(), now), BadRequestException);
  let invoked = false;
  const accessor = [];
  Object.defineProperty(accessor, "0", { enumerable: true, get() { invoked = true; return "course"; } });
  accessor.length = 1;
  assert.throws(() => createSearchIndexProjection(projection({ keywords: accessor }), publisher(), now), BadRequestException);
  assert.equal(invoked, false);
});

test("prevents stale and duplicate source events from overwriting current projections", () => {
  assert.deepEqual(decideSearchIndexEvent(null, 1, "upsert"), { apply: true, reason: "newer_version", operation: "upsert", version: 1 });
  assert.equal(decideSearchIndexEvent(4, 5, "delete").apply, true);
  assert.deepEqual(decideSearchIndexEvent(5, 4, "upsert"), { apply: false, reason: "stale_event", operation: "upsert", version: 4 });
  assert.deepEqual(decideSearchIndexEvent(5, 5, "delete"), { apply: false, reason: "duplicate_version", operation: "delete", version: 5 });
  assert.throws(() => decideSearchIndexEvent(-1, 1, "upsert"), BadRequestException);
  assert.throws(() => decideSearchIndexEvent(null, 1, "drop"), BadRequestException);
});

test("validates candidate tenant/resource boundaries and requires source reauthorization", () => {
  const result = validateSearchCandidates([projection()], context(), now);
  assert.equal(result.items.length, 1);
  assert.equal(result.authorizationRequired, true);
  assert.equal(result.exactCountsExposed, false);
  assert.throws(() => validateSearchCandidates([projection({ tenantId: "tenant-b" })], context(), now), ForbiddenException);
  assert.throws(() => validateSearchCandidates([projection({ resourceType: "student_record" })], context(), now), ForbiddenException);
});

test("rejects sparse or accessor-backed candidate arrays", () => {
  const sparse = []; sparse.length = 1;
  assert.throws(() => validateSearchCandidates(sparse, context(), now), BadRequestException);
  let invoked = false;
  const accessor = [];
  Object.defineProperty(accessor, "0", { enumerable: true, get() { invoked = true; return projection(); } });
  accessor.length = 1;
  assert.throws(() => validateSearchCandidates(accessor, context(), now), BadRequestException);
  assert.equal(invoked, false);
});


test("rejects proxy-backed trusted records and request arrays before invoking traps", () => {
  let invoked = false;
  const proxyContext = new Proxy(context(), {
    get() { invoked = true; throw new Error("proxy get trap must not execute"); },
    ownKeys() { invoked = true; throw new Error("proxy ownKeys trap must not execute"); }
  });
  assert.throws(() => buildCrossDomainSearchPlan({ query: "course" }, proxyContext, now), BadRequestException);
  assert.equal(invoked, false);

  const proxyRequest = new Proxy({ query: "course" }, {
    get() { invoked = true; throw new Error("proxy request get trap must not execute"); }
  });
  assert.throws(() => buildCrossDomainSearchPlan(proxyRequest, context(), now), BadRequestException);
  assert.equal(invoked, false);

  const proxyTypes = new Proxy(["course"], {
    get() { invoked = true; throw new Error("proxy array get trap must not execute"); }
  });
  assert.throws(() => buildCrossDomainSearchPlan({ query: "course", resourceTypes: proxyTypes }, context(), now), BadRequestException);
  assert.equal(invoked, false);

  const proxyProjection = new Proxy(projection(), {
    ownKeys() { invoked = true; throw new Error("proxy projection trap must not execute"); }
  });
  assert.throws(() => createSearchIndexProjection(proxyProjection, publisher(), now), BadRequestException);
  assert.equal(invoked, false);

  const proxyKeywords = new Proxy(["computing"], {
    getOwnPropertyDescriptor() { invoked = true; throw new Error("proxy keyword trap must not execute"); }
  });
  assert.throws(() => createSearchIndexProjection(projection({ keywords: proxyKeywords }), publisher(), now), BadRequestException);
  assert.equal(invoked, false);
});
