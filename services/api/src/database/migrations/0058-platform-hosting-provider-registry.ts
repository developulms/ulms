import { Db } from "mongodb";
import { defineMigration } from "./define-migration";

const COLLECTION = "platform_hosting_providers";

const validator = {
  $jsonSchema: {
    bsonType: "object",
    additionalProperties: false,
    required: [
      "_id", "schemaVersion", "providerId", "version", "status", "regions",
      "resourceTypes", "capabilities", "credentialRef", "publishedAt",
      "registeredBy", "registeredAt"
    ],
    properties: {
      _id: { bsonType: "string", pattern: "^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$" },
      schemaVersion: { enum: [1] },
      providerId: { bsonType: "string", enum: [
        "aws", "azure", "gcp", "cloudflare", "vercel", "netlify", "github-pages",
        "namecheap", "bluehost", "render", "railway", "digitalocean"
      ] },
      version: { bsonType: "string", pattern: "^(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)$" },
      status: { bsonType: "string", enum: ["active", "suspended"] },
      regions: { bsonType: "array", minItems: 1, maxItems: 100, uniqueItems: true, items: { bsonType: "string", pattern: "^[a-z0-9][a-z0-9-]{0,31}$" } },
      resourceTypes: { bsonType: "array", minItems: 1, maxItems: 10, uniqueItems: true, items: { bsonType: "string", enum: ["static-site", "web-app", "api-service", "worker", "mongodb-cluster", "object-storage", "queue", "identity-service", "observability"] } },
      capabilities: { bsonType: "array", minItems: 1, maxItems: 22, uniqueItems: true, items: { bsonType: "string", enum: [
        "provision", "scale", "backup", "restore", "network-policy", "static-web", "spa-fallback",
        "custom-domain", "managed-tls", "node-runtime", "oci-runtime", "long-running-process",
        "scheduled-jobs", "websockets", "private-network", "managed-mongodb", "object-storage",
        "queue", "secret-manager", "metrics", "logs", "snapshots"
      ] } },
      credentialRef: { bsonType: "string", pattern: "^(vault|secret)://[A-Za-z0-9][A-Za-z0-9._/-]{0,190}$" },
      publishedAt: { bsonType: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(?:\\.\\d{1,3})?Z$" },
      registeredBy: { bsonType: "string", minLength: 1, maxLength: 256 },
      registeredAt: { bsonType: "date" }
    }
  }
};

export const platformHostingProviderRegistryMigration = defineMigration({
  version: "0058",
  name: "platform-hosting-provider-registry",
  async up(database: Db) {
    const existing = await database.listCollections({ name: COLLECTION }, { nameOnly: false }).next();
    if (!existing) {
      await database.createCollection(COLLECTION, {
        validator,
        validationLevel: "strict",
        validationAction: "error"
      });
    } else {
      const options = existing.options;
      if (options?.validationLevel !== "strict" || options?.validationAction !== "error" ||
          JSON.stringify(options?.validator) !== JSON.stringify(validator)) {
        throw new Error("Existing hosting-provider collection does not match the exact strict validator.");
      }
    }
    await database.collection(COLLECTION).createIndex(
      { providerId: 1 },
      { name: "uq_platform_hosting_provider_id", unique: true }
    );
    await database.collection(COLLECTION).createIndex(
      { status: 1, registeredAt: -1, _id: 1 },
      { name: "ix_platform_hosting_provider_inventory" }
    );
  }
});
