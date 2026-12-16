import { defineMigration } from "./define-migration";

const identityLinkValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["tenantId", "subjectId", "studentResourceId", "status", "linkedAt", "linkedBy"],
    additionalProperties: false,
    properties: {
      tenantId: { bsonType: "string", minLength: 2, maxLength: 128 },
      subjectId: { bsonType: "string", minLength: 1, maxLength: 128 },
      studentResourceId: { bsonType: "string", minLength: 1, maxLength: 128 },
      status: { enum: ["ACTIVE", "REVOKED"] },
      linkedAt: { bsonType: "date" },
      linkedBy: { bsonType: "string", minLength: 1, maxLength: 128 }
    }
  }
};

function stable(value: unknown): string {
  if (Array.isArray(value)) return "[" + value.map(stable).join(",") + "]";
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return "{" + Object.keys(record).sort().map(key => JSON.stringify(key) + ":" + stable(record[key])).join(",") + "}";
  }
  return JSON.stringify(value);
}

function keyPattern(value: Record<string, unknown>): string {
  return JSON.stringify(Object.entries(value)
    .map(([key, direction]) => [key, Number(direction)] as const)
    .sort(([left], [right]) => left.localeCompare(right)));
}

async function ensureIndex(
  links: import("mongodb").Collection,
  keys: Record<string, 1 | -1>,
  options: { name: string; unique?: boolean; partialFilterExpression?: Record<string, unknown> }
): Promise<void> {
  const existing = await links.listIndexes().toArray();
  const expectedPattern = keyPattern(keys);
  const sameKeys = existing.find(index => keyPattern(index.key as Record<string, unknown>) === expectedPattern);
  if (sameKeys) {
    const compatible =
      Boolean(sameKeys.unique) === Boolean(options.unique) &&
      stable(sameKeys.partialFilterExpression ?? null) === stable(options.partialFilterExpression ?? null);
    if (!compatible) {
      throw new Error(`Student identity-link index ${options.name} conflicts with existing index ${sameKeys.name}; refusing an unsafe index replacement.`);
    }
    return;
  }
  await links.createIndex(keys, options);
}

export const studentIdentityLinksMigration = defineMigration({
  version: "0037",
  name: "create-tenant-student-identity-links",
  async up(database) {
    const existing = await database.listCollections(
      { name: "tenant_student_identity_links" },
      { nameOnly: true }
    ).next();

    if (!existing) {
      await database.createCollection("tenant_student_identity_links", {
        validator: identityLinkValidator,
        validationLevel: "strict",
        validationAction: "error"
      });
    } else {
      await database.command({
        collMod: "tenant_student_identity_links",
        validator: identityLinkValidator,
        validationLevel: "strict",
        validationAction: "error"
      });
    }

    const links = database.collection("tenant_student_identity_links");
    await ensureIndex(links, { tenantId: 1, subjectId: 1, status: 1 }, {
      name: "uq_tenant_student_identity_active_subject",
      unique: true,
      partialFilterExpression: { status: "ACTIVE" }
    });
    await ensureIndex(links, { tenantId: 1, studentResourceId: 1, status: 1 }, {
      name: "uq_tenant_student_identity_active_student",
      unique: true,
      partialFilterExpression: { status: "ACTIVE" }
    });
    await ensureIndex(links, { tenantId: 1, subjectId: 1, linkedAt: -1 }, {
      name: "ix_tenant_student_identity_subject_history"
    });
  }
});
