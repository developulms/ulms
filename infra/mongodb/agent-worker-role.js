// ULMS agent-worker MongoDB role (mongosh; self-managed MongoDB only).
// Atlas users must create the equivalent custom role in Database Access > Custom Roles.
// This role is limited to agent conversations/messages, current tenant membership lookup,
// academic course/calendar/curriculum/offering/organization/gradebook assessment, admissions intake, linked student-enrolment and learning assignment reads, insert-only token usage metering, approval consumption and user-consented memory reads. It cannot write institutional data or access arbitrary collections.
//
// Apply only after AGENT_WORKER_MONGODB_URI has been provisioned:
// mongosh "$ULMS_AGENT_WORKER_MONGODB_ADMIN_URI" --eval 'var ULMS_AGENT_WORKER_DB_NAME = "ulms"' --file infra/mongodb/agent-worker-role.js

if (typeof ULMS_AGENT_WORKER_DB_NAME !== "string" ||
    !/^[A-Za-z0-9_-]{1,63}$/.test(ULMS_AGENT_WORKER_DB_NAME)) {
  throw new Error("Set ULMS_AGENT_WORKER_DB_NAME to a valid database name before applying the agent-worker role.");
}

const agentDb = db.getSiblingDB(ULMS_AGENT_WORKER_DB_NAME);
const roleName = "ulmsAgentWorker";
const privileges = [
  { resource: { db: ULMS_AGENT_WORKER_DB_NAME, collection: "agent_conversations" }, actions: ["find", "update"] },
  { resource: { db: ULMS_AGENT_WORKER_DB_NAME, collection: "agent_messages" }, actions: ["find", "insert", "update"] },
  { resource: { db: ULMS_AGENT_WORKER_DB_NAME, collection: "agent_usage_records" }, actions: ["insert"] },
  { resource: { db: ULMS_AGENT_WORKER_DB_NAME, collection: "tenant_memberships" }, actions: ["find"] },
  { resource: { db: ULMS_AGENT_WORKER_DB_NAME, collection: "tenant_registry" }, actions: ["find"] },
  { resource: { db: ULMS_AGENT_WORKER_DB_NAME, collection: "tenant_student_identity_links" }, actions: ["find"] },
  { resource: { db: ULMS_AGENT_WORKER_DB_NAME, collection: "tenant_resource_registry" }, actions: ["find"] },
  { resource: { db: ULMS_AGENT_WORKER_DB_NAME, collection: "academic_courses" }, actions: ["find"] },
  { resource: { db: ULMS_AGENT_WORKER_DB_NAME, collection: "academic_curricula" }, actions: ["find"] },
  { resource: { db: ULMS_AGENT_WORKER_DB_NAME, collection: "academic_curricula" }, actions: ["find"] },
  { resource: { db: ULMS_AGENT_WORKER_DB_NAME, collection: "academic_calendars" }, actions: ["find"] },
  { resource: { db: ULMS_AGENT_WORKER_DB_NAME, collection: "academic_course_offerings" }, actions: ["find"] },
  { resource: { db: ULMS_AGENT_WORKER_DB_NAME, collection: "academic_organizations" }, actions: ["find"] },
  { resource: { db: ULMS_AGENT_WORKER_DB_NAME, collection: "academic_grade_assessments" }, actions: ["find"] },
  { resource: { db: ULMS_AGENT_WORKER_DB_NAME, collection: "admissions_intakes" }, actions: ["find"] },
  { resource: { db: ULMS_AGENT_WORKER_DB_NAME, collection: "learning_assignments" }, actions: ["find"] },
  { resource: { db: ULMS_AGENT_WORKER_DB_NAME, collection: "learning_submissions" }, actions: ["find"] },
  { resource: { db: ULMS_AGENT_WORKER_DB_NAME, collection: "agent_approvals" }, actions: ["find"] },
  { resource: { db: ULMS_AGENT_WORKER_DB_NAME, collection: "agent_approval_consumptions" }, actions: ["insert"] },
  { resource: { db: ULMS_AGENT_WORKER_DB_NAME, collection: "agent_memory_preferences" }, actions: ["find"] },
  { resource: { db: ULMS_AGENT_WORKER_DB_NAME, collection: "agent_memories" }, actions: ["find"] }
];

const existing = agentDb.getRole(roleName, { showPrivileges: true });
if (existing) agentDb.updateRole(roleName, { privileges, roles: [] });
else agentDb.createRole({ role: roleName, privileges, roles: [] });

print("Defined " + roleName + " on " + ULMS_AGENT_WORKER_DB_NAME +
  ". Assign it only to a dedicated agent-worker database user.");
