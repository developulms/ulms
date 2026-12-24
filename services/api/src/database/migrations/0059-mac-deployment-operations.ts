import { Db } from "mongodb";
import { defineMigration } from "./define-migration";

/**
 * Adds the persistence indexes required by the MAC deployment-operation repository.
 * This migration is intentionally additive: it does not rewrite existing operation
 * documents or install a validator over records that may already be in use.
 */
export const macDeploymentOperationsMigration = defineMigration({
  version: "0059",
  name: "index-mac-deployment-operations",
  async up(database: Db) {
    const collection = database.collection("mac_deployment_operations");
    await collection.createIndex(
      { operationId: 1 },
      { name: "uq_mac_deployment_operation_id", unique: true }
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
      { "lease.expiresAt": 1 },
      { name: "ix_mac_deployment_lease_expiry", sparse: true }
    );
  }
});
