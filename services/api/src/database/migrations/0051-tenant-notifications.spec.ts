import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Db } from "mongodb";
import { tenantNotificationsMigration } from "./0051-tenant-notifications";

describe("tenant notifications migration", () => {
  it("creates the strict inbox schema and tenant-recipient indexes after the outbox foundation", async () => {
    const collections = new Map<string, { options: Record<string, unknown> }>([
      ["tenant_outbox_events", { options: { validator: { $jsonSchema: { bsonType: "object" } }, validationLevel: "strict", validationAction: "error" } }],
    ]);
    const indexes: Array<{ collection: string; keys: Record<string, number>; options: Record<string, unknown> }> = [];
    const created: string[] = [];
    const database = {
      listCollections: ({ name }: { name: string }) => ({ next: async () => collections.get(name) ?? null }),
      createCollection: async (name: string, options: Record<string, unknown>) => {
        created.push(name);
        collections.set(name, { options });
      },
      collection: (name: string) => ({
        createIndex: async (keys: Record<string, number>, options: Record<string, unknown>) => {
          indexes.push({ collection: name, keys, options });
          return "index";
        },
      }),
    } as unknown as Db;

    await tenantNotificationsMigration.up(database);

    const options = collections.get("tenant_notifications")?.options;
    assert.equal(options?.validationLevel, "strict");
    assert.equal(options?.validationAction, "error");
    const validator = options?.validator as { $jsonSchema?: { required?: string[] } };
    assert.deepEqual(validator.$jsonSchema?.required, [
      "_id", "tenantId", "recipientSubjectId", "senderSubjectId", "title", "body", "category", "createdAt", "readAt",
    ]);
    assert.deepEqual(created, ["tenant_notifications"]);
    assert.deepEqual(indexes, [
      { collection: "tenant_notifications", keys: { tenantId: 1, recipientSubjectId: 1, createdAt: -1, _id: -1 }, options: { name: "ix_tenant_notification_inbox" } },
      { collection: "tenant_notifications", keys: { tenantId: 1, recipientSubjectId: 1, readAt: 1 }, options: { name: "ix_tenant_notification_unread" } },
    ]);
  });

  it("does not mutate collections when the strict transactional outbox is missing", async () => {
    const created: string[] = [];
    const database = {
      listCollections: () => ({ next: async () => null }),
      createCollection: async (name: string) => { created.push(name); },
    } as unknown as Db;
    await assert.rejects(tenantNotificationsMigration.up(database), /strict transactional outbox/i);
    assert.deepEqual(created, []);
  });

  it("fails closed instead of overwriting an incompatible existing notification validator", async () => {
    const created: string[] = [];
    const database = {
      listCollections: ({ name }: { name: string }) => ({ next: async () => name === "tenant_outbox_events"
        ? { options: { validator: { $jsonSchema: { bsonType: "object" } }, validationLevel: "strict", validationAction: "error" } }
        : { options: { validator: {}, validationLevel: "strict", validationAction: "error" } } }),
      createCollection: async (name: string) => { created.push(name); },
    } as unknown as Db;
    await assert.rejects(tenantNotificationsMigration.up(database), /exact strict notification validator/i);
    assert.deepEqual(created, []);
  });
});
