import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("application academic calendar and organization registers expose descriptive captions and scoped column headers", async () => {
  const source = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  const tables = [...source.matchAll(/<table>[\s\S]*?<\/table>/g)].map(match => match[0]);
  assert.equal(tables.length, 2, "the app shell should expose the calendar and organization registers here");

  const [calendars, organizations] = tables;
  assert.match(calendars, /<caption className="sr-only">Tenant-scoped academic calendars with academic year, date period, terms, lifecycle status and available actions<\/caption>/);
  assert.match(organizations, /<caption className="sr-only">Tenant-scoped academic organization hierarchy with name, code, organization type, lifecycle status and available actions<\/caption>/);

  for (const [name, table] of [["calendar", calendars], ["organization", organizations]]) {
    assert.equal((table.match(/<th scope="col">/g) || []).length, 5, name + " register must scope all five column headers");
    assert.equal((table.match(/<th(?:\\s|>)(?![^>]*scope="col")/g) || []).length, 0, name + " register must not leave unscoped column headers");
  }
});
