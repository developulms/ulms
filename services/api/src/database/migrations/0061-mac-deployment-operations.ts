import { Db } from "mongodb";
import { defineMigration } from "./define-migration";

/** Additive indexes for tenant-scoped MAC deployment operations. */
export const macDeploymentOperationsMigration = defineMigration({
  version: "0061",
  name: "index-mac-deployment-operations",
  async up(database: Db) {
    const collection = database.collection("mac_deployment_operations");
    await collection.createIndex(
      { tenantId: 1, operationId: 1 },
      { name: "uq_mac_deployment_tenant_operation", unique: true }
    );
    await collection.createIndex(
      { tenantId: 1, idempotencyKey: 1 },
      { name: "uq_mac_deployment_tenant_idempotency", unique: true }
    );
    await collection.createIndex(
      { tenantId: 1, state: 1, createdAt: -1 },
      { name: "ix_mac_deployment_tenant_state_created" }
    );
    await collection.createIndex(
      { tenantId: 1, "lease.expiresAt": 1 },
      { name: "ix_mac_deployment_tenant_lease_expiry", sparse: true }
    );
  }
});
