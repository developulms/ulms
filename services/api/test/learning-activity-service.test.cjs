const test = require("node:test");
const assert = require("node:assert/strict");
const { ForbiddenException, BadRequestException } = require("@nestjs/common");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");
const { AuthorizationService } = require("../dist/authorization/authorization.service");
const { LearningActivityService } = require("../dist/learning/learning-activity.service");
const { validateCreateLearningActivity } = require("../dist/learning/learning-activity.validation");

function matches(row, filter) {
  return Object.entries(filter).every(([key, expected]) => {
    if (key === "$or") return expected.some(branch => matches(row, branch));
    if (expected && typeof expected === "object" && "$in" in expected) return expected.$in.includes(row[key]);
    if (expected && typeof expected === "object" && "$ne" in expected) return row[key] !== expected.$ne;
    return row[key] === expected;
  });
}
function setup(subjectId = "instructor-1", roles = ["instructor"], permissions = [
  "learning.activity.read", "learning.activity.manage", "learning.activity.self.read", "learning.activity.self.complete"
]) {
  const context = new TenantContextService();
  const now = new Date("2026-12-20T10:00:00.000Z");
  const resources = new Map([
    ["offering-resource", { _id:"offering-resource", tenantId:"university-a", resourceType:"course_offering", resourceId:"offering-1", status:"active" }],
    ["student-resource", { _id:"student-resource", tenantId:"university-a", resourceType:"student", resourceId:"student-1", status:"active" }],
    ["enrollment-resource", { _id:"enrollment-resource", tenantId:"university-a", resourceType:"enrollment", studentResourceId:"student-1", parentResourceId:"offering-1", status:"active" }]
  ]);
  const memberships = new Map([["membership", { _id:"membership", tenantId:"university-a", subjectId:"student-subject", status:"active", roles:["student"] }]]);
  const links = new Map([["link", { _id:"link", tenantId:"university-a", subjectId:"student-subject", studentResourceId:"student-1", status:"ACTIVE", linkedAt:now, linkedBy:"registrar-1" }]]);
  const activities = new Map();
  const completions = new Map();
  const calls = { events:[], inserts:[] };
  const session = { id:"learning-activity-transaction" };
  const collection = (map, insertLog = []) => ({
    findOne: async filter => [...map.values()].find(row => matches(row, filter)) ?? null,
    find: filter => {
      let rows = [...map.values()].filter(row => matches(row, filter));
      const cursor = {
        sort: spec => { rows.sort((a,b) => { for (const [key,direction] of Object.entries(spec)) { if(a[key]<b[key])return -direction;if(a[key]>b[key])return direction; } return 0; }); return cursor; },
        limit: n => { rows = rows.slice(0,n); return cursor; },
        toArray: async () => rows
      };
      return cursor;
    },
    insertOne: async (doc, activeSession) => { map.set(doc._id, doc); insertLog.push({doc,session:activeSession}); return { acknowledged:true }; },
    updateOne: async (filter, update, activeSession) => {
      const row = [...map.values()].find(value => matches(value, filter));
      if (!row) return { matchedCount:0, modifiedCount:0 };
      Object.assign(row, update.$set ?? {});
      return { matchedCount:1, modifiedCount:1 };
    }
  });
  const collections = { forCollection: name =>
    name === "tenant_resource_registry" ? collection(resources) :
    name === "tenant_memberships" ? collection(memberships) :
    name === "tenant_student_identity_links" ? collection(links) :
    name === "learning_activity_completions" ? collection(completions, calls.inserts) :
    collection(activities, calls.inserts)
  };
  const mongo = { withTransaction: async operation => operation(session) };
  const outbox = { append: async (event, activeSession) => { calls.events.push({event,session:activeSession}); return "activity-event"; } };
  const service = new LearningActivityService(mongo, context, new AuthorizationService(context), outbox, collections);
  const principal = { subjectId, tenantIds:["university-a"], permissions };
  const run = operation => context.run({ tenantId:"university-a", subjectId, principal }, operation);
  return { service, run, resources, memberships, links, activities, completions, calls, session, now };
}
const validInput = {
  courseOfferingId:"offering-1", activityType:"reading", title:"Week one reading",
  instructions:"Read the introduction and reflect on the key concepts.", completionMode:"acknowledge"
};

test("creates a tenant-scoped draft activity and transactional outbox event", async () => {
  const { service, run, activities, calls, session } = setup();
  const created = await run(() => service.create(validInput));
  assert.equal(created.status, "draft");
  assert.equal(created.courseOfferingId, "offering-1");
  assert.equal(activities.size, 1);
  assert.equal(calls.events[0].event.eventType, "learning.activity.created");
  assert.equal(calls.events[0].session, session);
});

test("publishes only creator-owned drafts and archives are owner controlled", async () => {
  const owner = setup();
  const created = await owner.run(() => owner.service.create(validInput));
  const published = await owner.run(() => owner.service.publish(created._id));
  assert.equal(published.status, "published");
  assert.equal(owner.calls.events.at(-1).event.eventType, "learning.activity.published");

  const other = setup("instructor-2");
  const foreign = await other.run(() => other.service.create(validInput));
  other.activities.get(foreign._id).createdBy = "instructor-1";
  await assert.rejects(other.run(() => other.service.archive(foreign._id)), ForbiddenException);
});

test("records learner acknowledgement only for an active linked student with active enrolment", async () => {
  const instructor = setup();
  const created = await instructor.run(() => instructor.service.create(validInput));
  await instructor.run(() => instructor.service.publish(created._id));
  const learner = setup("student-subject", ["student"], ["learning.activity.self.complete"]);
  learner.activities.set(created._id, { ...instructor.activities.get(created._id), tenantId:"university-a" });
  const result = await learner.run(() => learner.service.complete(created._id));
  assert.equal(result.completionState, "completed");
  assert.equal(learner.completions.size, 1);
  assert.equal(learner.calls.events[0].event.eventType, "learning.activity.completed");
});

test("rejects malformed windows and task completion modes", () => {
  assert.throws(() => validateCreateLearningActivity({ ...validInput, closesAt:"2026-12-20T09:00:00.000Z", opensAt:"2026-12-20T10:00:00.000Z" }), BadRequestException);
  assert.throws(() => validateCreateLearningActivity({ ...validInput, activityType:"task", completionMode:"acknowledge" }), BadRequestException);
  assert.throws(() => validateCreateLearningActivity({ ...validInput, opensAt:"2026-12-20" }), BadRequestException);
});
