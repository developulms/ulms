import { tenantNotificationPreferencesMigration } from "./0052-tenant-notification-preferences";

describe("tenant notification preferences migration", () => {
  it("defines strict tenant/actor-scoped preferences and a unique actor index", async () => {
    const collections = new Map<string, { options: Record<string, unknown> }>();
    const createIndex = jest.fn().mockResolvedValue("created");
    const database = {
      listCollections: jest.fn(({ name }: { name: string }) => ({ next: async () => collections.get(name) ?? null })),
      createCollection: jest.fn(async (name: string, options: Record<string, unknown>) => { collections.set(name, { options }); }),
      collection: jest.fn(() => ({ createIndex }))
    };
    await tenantNotificationPreferencesMigration.up(database as never);
    const schema = collections.get("tenant_notification_preferences")?.options.validator as { $jsonSchema?: { required?: string[]; additionalProperties?: boolean } };
    expect(schema.$jsonSchema?.required).toEqual(expect.arrayContaining(["tenantId", "actorId", "mutedCategories", "updatedAt"]));
    expect(schema.$jsonSchema?.additionalProperties).toBe(false);
    expect(createIndex).toHaveBeenCalledWith(
      { tenantId: 1, actorId: 1 }, { name: "uq_tenant_notification_preferences_actor", unique: true }
    );
  });
});
