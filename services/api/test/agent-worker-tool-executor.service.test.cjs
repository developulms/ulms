const test = require("node:test");
const assert = require("node:assert/strict");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");
const { AuthorizationService } = require("../dist/authorization/authorization.service");
const { AgentWorkerIdentityService } = require("../dist/agent/agent-worker-identity.service");
const { AgentWorkerToolExecutorService } = require("../dist/agent/agent-worker-tool-executor.service");

function fixture({ permissions = ["academic.course.read"], membership = true } = {}) {
  const queries = [];
  const audits = [];
  const collections = {
    tenant_memberships: {
      async findOne(filter) {
        queries.push({ collection: "tenant_memberships", filter });
        return membership ? {
          subjectId: filter.subjectId,
          tenantId: filter.tenantId,
          status: "active",
          roles: ["lecturer"],
          permissions
        } : null;
      }
    },
    tenant_registry: {
      async findOne(filter) {
        queries.push({ collection: "tenant_registry", filter });
        return { slug: filter.slug, status: "active" };
      }
    },
    academic_courses: {
      find(filter, options) {
        queries.push({ collection: "academic_courses", filter, options });
        return {
          sort() { return this; },
          limit() { return this; },
          async toArray() {
            return [{
              _id: "course-1", tenantId: filter.tenantId, code: "CS101",
              title: "Computing", credits: 3, status: "active",
              updatedAt: new Date("2026-12-17T10:00:00.000Z")
            }];
          }
        };
      }
    }
  };
  const mongo = { isConnected: true, db: { collection(name) { return collections[name]; } } };
  const worker = {
    require() { return { workerId: "agent-worker", correlationId: "corr-1" }; },
    assertPermission(permission) {
      if (!["agent.execute", "audit.write"].includes(permission)) throw new Error("missing worker permission");
    }
  };
  const audit = { async append(...args) { audits.push(args); } };
  const tenantContext = new TenantContextService();
  const identities = new AgentWorkerIdentityService(mongo);
  const authorization = new AuthorizationService(tenantContext);
  const executor = new AgentWorkerToolExecutorService(mongo, identities, tenantContext, authorization, worker, audit);
  return { executor, queries, audits };
}

test("worker tool executor resolves current membership and reads only tenant-scoped academic courses", async () => {
  const f = fixture();
  const result = await f.executor.execute("academic.courses.list", { status: "active", limit: 10 }, "tenant-a", "user-a");
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].code, "CS101");
  assert.equal("tenantId" in result.items[0], false);
  const courseQuery = f.queries.find(query => query.collection === "academic_courses");
  assert.deepEqual(courseQuery.filter, { tenantId: "tenant-a", status: "active" });
  assert.deepEqual(f.audits.map(audit => audit[3]), ["started", "succeeded"]);
});

test("worker tool executor fails closed when membership or current permission is absent", async () => {
  const noMembership = fixture({ membership: false });
  await assert.rejects(noMembership.executor.execute("academic.courses.list", {}, "tenant-a", "user-a"), /membership could not be verified/);
  const noPermission = fixture({ permissions: [] });
  await assert.rejects(noPermission.executor.execute("academic.courses.list", {}, "tenant-a", "user-a"), /lacks a required permission/);
  assert.equal(noPermission.queries.some(query => query.collection === "academic_courses"), false);
});

test("worker tool executor rejects unknown tools and unbounded arguments before database reads", async () => {
  const f = fixture();
  await assert.rejects(f.executor.execute("academic.grades.release", {}, "tenant-a", "user-a"), /not registered/);
  await assert.rejects(f.executor.execute("academic.courses.list", { tenantId: "tenant-b" }, "tenant-a", "user-a"), /unsupported properties/);
  await assert.rejects(f.executor.execute("academic.courses.list", { limit: 1000 }, "tenant-a", "user-a"), /between 1 and 100/);
  assert.equal(f.queries.length, 0);
});
