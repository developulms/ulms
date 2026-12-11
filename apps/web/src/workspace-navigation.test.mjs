import test from "node:test";
import assert from "node:assert/strict";
import { filterWorkspaceGroups } from "./workspace-navigation.mjs";

const groups = [
  { title: "ACADEMIC", items: [
    { id: "calendar", label: "Academic calendars", icon: "▦", api: true },
    { id: "gradebook", label: "Gradebook", icon: "▤", api: true },
  ] },
  { title: "PLATFORM GOVERNANCE", items: [
    { id: "macEnvironment", label: "MAC · Environment", icon: "⚙" },
    { id: "mad", label: "MAD · Operations", icon: "◉" },
  ] },
];

test("empty and whitespace queries preserve every group and item", () => {
  assert.deepEqual(filterWorkspaceGroups(groups), groups);
  assert.deepEqual(filterWorkspaceGroups(groups, "  "), groups);
});

test("matching is case-insensitive and ignores surrounding whitespace", () => {
  assert.deepEqual(filterWorkspaceGroups(groups, "  GRADEBOOK "), [
    { title: "ACADEMIC", items: [groups[0].items[1]] },
  ]);
});

test("group headings are searchable without exposing unrelated items", () => {
  assert.deepEqual(filterWorkspaceGroups(groups, "platform governance"), [
    { title: "PLATFORM GOVERNANCE", items: groups[1].items },
  ]);
});

test("workspace identifiers are searchable", () => {
  assert.deepEqual(filterWorkspaceGroups(groups, "macEnvironment"), [
    { title: "PLATFORM GOVERNANCE", items: [groups[1].items[0]] },
  ]);
});

test("empty groups are removed when no workspace matches", () => {
  assert.deepEqual(filterWorkspaceGroups(groups, "does-not-exist"), []);
});

test("source navigation groups and items are not mutated", () => {
  const before = structuredClone(groups);
  filterWorkspaceGroups(groups, "academic");
  assert.deepEqual(groups, before);
});


test("workspace descriptions are searchable without exposing unrelated items", () => {
  const described = [
    { title: "ACADEMIC", items: [
      { id: "calendar", label: "Calendars", description: "Published term dates and academic years" },
      { id: "gradebook", label: "Gradebook", description: "Assessment setup and results" }
    ]}
  ];
  assert.deepEqual(filterWorkspaceGroups(described, "published term dates"), [
    { title: "ACADEMIC", items: [described[0].items[0]] }
  ]);
});

test("application navigation supplies workspace descriptions to the global search index", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  assert.ok(source.includes("items:group.items.map(item=>({...item,description:meta[item.id].description}))"));
  assert.ok(source.includes("filterWorkspaceGroups(searchableGroups,search)"));
});
