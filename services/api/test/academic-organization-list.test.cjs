const test = require("node:test");
const assert = require("node:assert/strict");
const { BadRequestException, ForbiddenException } = require("@nestjs/common");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");
const { AuthorizationService } = require("../dist/authorization/authorization.service");
const { AcademicOrganizationService } = require("../dist/academic/academic-organization.service");

function setup(permissions = ["academic.organization.read"]) {
  const context = new TenantContextService();
  const calls = { filter: null, sort: null, limit: null };
  const expected = [{ _id: "faculty-1", tenantId: "university-a", type: "faculty" }];
  const cursor = {
    sort(value) { calls.sort = value; return this; },
    limit(value) { calls.limit = value; return this; },
    toArray: async () => expected
  };
  const collection = {
    find(filter) { calls.filter = filter; return cursor; }
  };
  const service = new AcademicOrganizationService(
    { withTransaction: async operation => operation({}) },
    context,
    new AuthorizationService(context),
    { append: async () => "unused" },
    { forCollection: name => {
      assert.equal(name, "academic_organizations");
      return collection;
    }}
  );
  const principal = { subjectId: "registrar-1", tenantIds: ["university-a"], permissions };
  return { context, calls, service, principal, expected };
}

test("lists organizations only through tenant context with bounded deterministic query", async () => {
  const { context, calls, service, principal, expected } = setup();
  const result = await context.run({
    tenantId: "university-a", subjectId: "registrar-1", principal
  }, () => service.listChildren("campus-1", "active", 75));
  assert.deepEqual(result, expected);
  assert.deepEqual(calls.filter, { parentId: "campus-1", status: "active" });
  assert.deepEqual(calls.sort, { type: 1, name: 1 });
  assert.equal(calls.limit, 75);
});

test("rejects unbounded, invalid status and unauthorised organization listings", async () => {
  const invalid = setup();
  await assert.rejects(
    invalid.context.run({
      tenantId: "university-a", subjectId: "registrar-1", principal: invalid.principal
    }, () => invalid.service.listChildren(undefined, "active", 101)),
    BadRequestException
  );
  await assert.rejects(
    invalid.context.run({
      tenantId: "university-a", subjectId: "registrar-1", principal: invalid.principal
    }, () => invalid.service.listChildren(undefined, "deleted")),
    BadRequestException
  );
  const denied = setup([]);
  await assert.rejects(
    denied.context.run({
      tenantId: "university-a", subjectId: "registrar-1", principal: denied.principal
    }, () => denied.service.listChildren()),
    ForbiddenException
  );
});
