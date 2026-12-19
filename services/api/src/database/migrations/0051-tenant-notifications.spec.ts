import type { Db } from "mongodb";
import { describe, expect, it, vi } from "vitest";
import { tenantNotificationsMigration } from "./0051-tenant-notifications";

describe("tenant notifications migration", () => {
  it("creates the strict inbox schema and tenant-recipient indexes after the outbox foundation", async () => {
    const collections = new Map<string, { options: Record<string, unknown> }>([
      ["tenant_outbox_events", { options: { validator: { $jsonSchema: { bsonType: "object" } }, validationLevel: "strict", validationAction: "error" } }],
    ]);
    const indexes = new Map<string, ReturnType<typeof vi.fn>>();
    const database = {
      listCollections: vi.fn(({ name }: { name: string }) => ({ next: async () => collections.get(name) ?? null })),
      createCollection: vi.fn(async (name: string, options: Record<string, unknown>) => { collections.set(name, { options }); }),
      collection: vi.fn((name: string) => {
        const createIndex = vi.fn().mockResolvedValue("index");
        indexes.set(name, createIndex);
        return { createIndex };
      }),
    } as unknown as Db;

    await tenantNotificationsMigration.up(database);

    expect(collections.get("tenant_notifications")?.options).toMatchObject({ validationLevel: "strict", validationAction: "error" });
    expect(indexes.get("tenant_notifications")).toHaveBeenCalledWith(
      { tenantId: 1, recipientSubjectId: 1, createdAt: -1, _id: -1 }, { name: "ix_tenant_notification_inbox" },
    );
    expect(indexes.get("tenant_notifications")).toHaveBeenCalledWith(
      { tenantId: 1, recipientSubjectId: 1, readAt: 1 }, { name: "ix_tenant_notification_unread" },
    );
  });

  it("does not mutate collections when the strict transactional outbox is missing", async () => {
    const database = {
      listCollections: vi.fn(() => ({ next: async () => null })),
      createCollection: vi.fn(),
    } as unknown as Db;
    await expect(tenantNotificationsMigration.up(database)).rejects.toThrow(/strict transactional outbox/i);
    expect(database.createCollection).not.toHaveBeenCalled();
  });

  it("fails closed instead of overwriting an incompatible existing notification validator", async () => {
    const database = {
      listCollections: vi.fn(({ name }: { name: string }) => ({ next: async () => name === "tenant_outbox_events"
        ? { options: { validator: {}, validationLevel: "strict", validationAction: "error" } }
        : { options: { validator: {}, validationLevel: "strict", validationAction: "error" } } })),
      createCollection: vi.fn(),
    } as unknown as Db;
    await expect(tenantNotificationsMigration.up(database)).rejects.toThrow(/exact strict notification validator/i);
    expect(database.createCollection).not.toHaveBeenCalled();
  });
});
