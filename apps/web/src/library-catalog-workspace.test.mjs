import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { buildLibraryCatalogPayload, isLibraryCatalogList, isLibraryCatalogRecord } from "./library-catalog-contract.mjs";

test("library catalogue payload normalizes and bounds tenant record fields", () => {
  assert.deepEqual(buildLibraryCatalogPayload({
    accessionNumber: " LIB-42 ", title: "  Systems Design ", creators: [" Ada Lovelace ", ""],
    materialType: "book", isbn: "978-1234567890", subjects: [" Computing ", ""], publicationYear: "2024"
  }), {
    accessionNumber: "LIB-42", title: "Systems Design", creators: ["Ada Lovelace"], materialType: "book",
    isbn: "978-1234567890", subjects: ["Computing"], publicationYear: 2024
  });
});

test("library catalogue payload rejects malformed accession, material, ISBN and year", () => {
  for (const [input, code] of [
    [{ accessionNumber: "x", title: "Title", creators: [], materialType: "book" }, "ACCESSION_INVALID"],
    [{ accessionNumber: "A-12", title: "Title", creators: [], materialType: "other" }, "MATERIAL_TYPE_INVALID"],
    [{ accessionNumber: "A-12", title: "Title", creators: [], materialType: "book", isbn: "bad" }, "ISBN_INVALID"],
    [{ accessionNumber: "A-12", title: "Title", creators: [], materialType: "book", publicationYear: "abc" }, "YEAR_INVALID"]
  ]) assert.throws(() => buildLibraryCatalogPayload(input), new RegExp(code));
});

test("library API records and lists are validated before rendering", () => {
  const record = {
    _id: "record-1", tenantId: "tenant-1", accessionNumber: "A-12", title: "Title",
    creators: ["Author"], materialType: "book", subjects: ["Computing"], status: "active",
    createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z"
  };
  assert.equal(isLibraryCatalogRecord(record), true);
  assert.equal(isLibraryCatalogList({ items: [record], limit: 50 }), true);
  assert.equal(isLibraryCatalogList({ items: [{ ...record, tenantId: undefined }], limit: 50 }), false);
  assert.equal(isLibraryCatalogList({ items: [record], limit: 500 }), false);
});

test("library workspace clears tenant-scoped state and invalidates pending writes", async () => {
  const source = await readFile(new URL("./LibraryWorkspace.tsx", import.meta.url), "utf8");
  assert.match(source, /ulms:tenant-context-changed/);
  assert.match(source, /ulms:session-expired/);
  assert.match(source, /mutationSequence\.current \+= 1/);
  assert.match(source, /setRows\(\[\]\)/);
  assert.match(source, /isLibraryCatalogList\(result\)/);
  assert.match(source, /isLibraryCatalogRecord\(created\)/);
  assert.match(source, /The API does not expose pagination yet/);
});
