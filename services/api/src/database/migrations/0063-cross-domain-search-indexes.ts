import { Db } from "mongodb";
import { defineMigration } from "./define-migration";

const SEARCH_INDEXES = [
  {
    collection: "academic_courses",
    name: "text_search_academic_courses",
    keys: { tenantId: 1, title: "text", code: "text", description: "text" },
    weights: { title: 10, code: 6, description: 1 }
  },
  {
    collection: "academic_course_offerings",
    name: "text_search_academic_course_offerings",
    keys: { tenantId: 1, title: "text", code: "text" },
    weights: { title: 10, code: 6 }
  },
  {
    collection: "library_catalog",
    name: "text_search_library_catalog",
    keys: { tenantId: 1, title: "text", accessionNumber: "text", creators: "text", subjects: "text" },
    weights: { title: 10, accessionNumber: 8, creators: 4, subjects: 2 }
  },
  {
    collection: "tenant_notices",
    name: "text_search_tenant_notices",
    keys: { tenantId: 1, title: "text", body: "text" },
    weights: { title: 10, body: 1 }
  },
  {
    collection: "learning_content_items",
    name: "text_search_learning_content_items",
    keys: { tenantId: 1, title: "text" },
    weights: { title: 10 }
  }
] as const;

export const crossDomainSearchIndexesMigration = defineMigration({
  version: "0063",
  name: "create-tenant-scoped-cross-domain-search-indexes",
  async up(database: Db) {
    for (const index of SEARCH_INDEXES) {
      const exists = await database.listCollections({ name: index.collection }, { nameOnly: true }).hasNext();
      if (!exists) {
        throw new Error(`Cross-domain search requires the existing ${index.collection} collection; no collection was created.`);
      }
      await database.collection(index.collection).createIndex(index.keys, {
        name: index.name,
        weights: index.weights,
        default_language: "none"
      });
    }
  }
});
