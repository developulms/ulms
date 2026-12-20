const test = require("node:test");
const assert = require("node:assert/strict");
const { BadRequestException } = require("@nestjs/common");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");
const { AuthorizationService } = require("../dist/authorization/authorization.service");
const { CrossDomainSearchService } = require("../dist/search/cross-domain-search.service");

function setup({ permissions = [], rows = {} } = {}) {
  const tenant = new TenantContextService();
  const calls = [];
  const collections = {
    academic_courses: rows.academic_courses ?? [],
    academic_course_offerings: rows.academic_course_offerings ?? [],
    library_catalog: rows.library_catalog ?? [],
    tenant_notices: rows.tenant_notices ?? [],
    learning_content_items: rows.learning_content_items ?? [],
    tenant_resource_registry: rows.tenant_resource_registry ?? []
  };
  const factory = {
    forCollection(name) {
      return {
        find(filter) {
          calls.push({ name, filter });
          let values = (collections[name] ?? []).filter(row =>
            row.tenantId === tenant.require().tenantId &&
            (!filter.status || row.status === filter.status));
          if (filter.resourceType) values = values.filter(row => row.resourceType === filter.resourceType);
          if (filter.resourceId && filter.resourceId.$in) values = values.filter(row => filter.resourceId.$in.includes(row.resourceId));
          const cursor = {
            sort() { return cursor; },
            limit(n) { values = values.slice(0, n); return cursor; },
            toArray: async () => values
          };
          return cursor;
        }
      };
    }
  };
  const service = new CrossDomainSearchService(
    tenant, new AuthorizationService(tenant), factory
  );
  const principal = { subjectId: "user-1", tenantIds: ["tenant-a"], permissions };
  const run = operation => tenant.run({ tenantId: "tenant-a", subjectId: "user-1", principal }, operation);
  return { service, run, calls };
}
const stamp = new Date("2026-12-20T12:00:00.000Z");
const doc = (id, fields = {}) => ({
  _id: id, tenantId: "tenant-a", title: "Research systems", status: "active",
  updatedAt: stamp, ...fields
});

test("cross-domain search returns only records from explicitly authorized sources", async () => {
  const { service, run, calls } = setup({
    permissions: ["academic.course.read", "library.catalog.read"],
    rows: {
      academic_courses: [doc("course-1", { code: "RES-101" })],
      library_catalog: [doc("book-1", { accessionNumber: "LIB-101", creators: ["Author"] })],
      tenant_notices: [doc("notice-1", { status: "published" })]
    }
  });
  const result = await run(() => service.search("research"));
  assert.deepEqual(result.results.map(item => item.id).sort(), ["book-1", "course-1"]);
  assert.deepEqual(result.sourcesSearched.sort(), ["academic-courses", "library-catalog"]);
  assert.ok(calls.every(call => call.filter.$text.$search === "research"));
  assert.ok(!calls.some(call => call.name === "tenant_notices"));
  assert.ok(result.results.every(item => !("tenantId" in item) && !("createdBy" in item)));
});

test("cross-domain search limits notices to published records and learning content to active offerings", async () => {
  const { service, run } = setup({
    permissions: ["communications.notice.read", "learning.content.read"],
    rows: {
      tenant_notices: [
        doc("notice-draft", { status: "draft" }),
        doc("notice-published", { status: "published" })
      ],
      learning_content_items: [
        doc("content-active", { status: "published", courseOfferingId: "offering-1" }),
        doc("content-orphan", { status: "published", courseOfferingId: "offering-2" })
      ],
      tenant_resource_registry: [
        { _id: "resource-1", tenantId: "tenant-a", resourceType: "course_offering", resourceId: "offering-1", status: "active" }
      ]
    }
  });
  const result = await run(() => service.search("research", "10"));
  assert.deepEqual(result.results.map(item => item.id).sort(), ["content-active", "notice-published"]);
  assert.ok(result.results.every(item => item.id !== "notice-draft" && item.id !== "content-orphan"));
});

test("cross-domain search rejects malformed queries and unbounded result limits", async () => {
  const { service, run } = setup({ permissions: ["academic.course.read"] });
  await assert.rejects(run(() => service.search(" ")), BadRequestException);
  await assert.rejects(run(() => service.search("x")), BadRequestException);
  await assert.rejects(run(() => service.search("valid\u0000query")), BadRequestException);
  await assert.rejects(run(() => service.search("valid query", "51")), BadRequestException);
});
