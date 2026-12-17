// ULMS agent-worker MongoDB role (mongosh; self-managed MongoDB only).
//
// IMPORTANT: MongoDB Atlas does not accept db.createRole() via mongosh. On Atlas, create this custom role
// through Database & Network Access > Custom Roles (or Atlas CLI/Administration API) using the
// collection privileges below. Apply this script only to self-managed MongoDB deployments.
//
// Apply with a privileged MongoDB administrator after the dedicated
// AGENT_WORKER_MONGODB_URI runtime and database user have been provisioned.
// mongosh "$ULMS_AGENT_WORKER_MONGODB_ADMIN_URI" --eval 'var ULMS_AGENT_WORKER_DB_NAME = "ulms"' --file infra/mongodb/agent-worker-role.js
//
// This role is intentionally separate from ulmsSystemWorker. It cannot read
// arbitrary tenant collections, platform audit events, worker credentials,
// token revocations, or outbox lease state.

if (typeof ULMS_AGENT_WORKER_DB_NAME !== "string" ||
    !/^[A-Za-z0-9_-]{1,63}$/.test(ULMS_AGENT_WORKER_DB_NAME)) {
  throw new Error("Set ULMS_AGENT_WORKER_DB_NAME to a valid database name before applying the agent-worker role.");
}

const agentDb = db.getSiblingDB(ULMS_AGENT_WORKER_DB_NAME);
const roleName = "ulmsAgentWorker";
const privileges = [
  {
    resource: { db: ULMS_AGENT_WORKER_DB_NAME, collection: "agent_conversations" },
    actions: ["find", "update"]
  },
  {
    resource: { db: ULMS_AGENT_WORKER_DB_NAME, collection: "agent_messages" },
    actions: ["find", "insert", "update"]
  }
];

const existing = agentDb.getRole(roleName, { showPrivileges: true });
if (existing) {
  agentDb.updateRole(roleName, { privileges, roles: [] });
} else {
  agentDb.createRole({ role: roleName, privileges, roles: [] });
}

print("Defined " + roleName + " on " + ULMS_AGENT_WORKER_DB_NAME +
  ". Assign it only to a dedicated agent-worker database user.");
