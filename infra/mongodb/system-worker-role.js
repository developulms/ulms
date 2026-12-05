// ULMS system-worker MongoDB role (mongosh).
//
// Invoke only after a dedicated worker MongoClient/runtime exists:
// mongosh "$ULMS_WORKER_MONGODB_ADMIN_URI" --eval 'var ULMS_WORKER_DB_NAME = "ulms"' --file infra/mongodb/system-worker-role.js
//
// This script defines permissions; it does not create a user, rotate credentials,
// or activate a worker. Keep the worker URI separate from the API URI.

if (typeof ULMS_WORKER_DB_NAME !== "string" ||
    !/^[A-Za-z0-9_-]{1,63}$/.test(ULMS_WORKER_DB_NAME)) {
  throw new Error("Set ULMS_WORKER_DB_NAME to a valid database name before applying the worker role.");
}

const workerDb = db.getSiblingDB(ULMS_WORKER_DB_NAME);
const roleName = "ulmsSystemWorker";
const privileges = [
  {
    resource: { db: ULMS_WORKER_DB_NAME, collection: "outbox_events" },
    actions: ["find", "update"]
  },
  {
    resource: { db: ULMS_WORKER_DB_NAME, collection: "platform_system_workers" },
    actions: ["find"]
  },
  {
    resource: { db: ULMS_WORKER_DB_NAME, collection: "platform_system_worker_revocations" },
    actions: ["find"]
  },
  {
    resource: { db: ULMS_WORKER_DB_NAME, collection: "platform_audit_events" },
    actions: ["insert"]
  }
];

const existing = workerDb.getRole(roleName, { showPrivileges: true });
if (existing) {
  // Replace the complete privilege set so stale/broader grants are not retained.
  workerDb.updateRole(roleName, { privileges, roles: [] });
} else {
  workerDb.createRole({ role: roleName, privileges, roles: [] });
}

print("Defined " + roleName + " on " + ULMS_WORKER_DB_NAME +
  ". Assign it only to a dedicated worker-runtime database user.");
