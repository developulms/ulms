import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("academic calendar row actions identify the affected calendar or term", async () => {
  const source = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  for (const label of [
    'aria-label={"Activate term "+term.name+" ("+term.code+")"}',
    'aria-label={"Manage dependencies for term "+term.name+" ("+term.code+")"}',
    'aria-label={"Complete term "+term.name+" ("+term.code+")"}',
    'aria-label={"Cancel term "+term.name+" ("+term.code+")"}',
    'aria-label={"View history for academic calendar "+r.name}',
    'aria-label={"Edit details for academic calendar "+r.name}',
    'aria-label={"Edit terms for academic calendar "+r.name}',
    'aria-label={"Publish academic calendar "+r.name}',
    'aria-label={"Archive academic calendar "+r.name}',
    'aria-label={"Reopen academic calendar "+r.name}'
  ]) assert.ok(source.includes(label), "missing contextual action name: " + label);
});

test("academic organization edit, move, archive and restore actions identify the affected unit", async () => {
  const source = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  for (const label of [
    'aria-label={"Save organization name for "+r.code}',
    'aria-label={"Cancel editing organization "+r.code}',
    'aria-label={"Save parent move for organization "+r.code}',
    'aria-label={"Cancel parent move for organization "+r.code}',
    'aria-label={"Edit name for organization "+r.code}',
    'aria-label={"Move organization "+r.code}',
    'aria-label={"Archive organization "+r.code}',
    'aria-label={"Restore organization "+r.code}'
  ]) assert.ok(source.includes(label), "missing contextual action name: " + label);
});

test("academic register accessible labels retain each functional action handler exactly once", async () => {
  const source = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  for (const handler of [
    "onClick={()=>activateTerm(r,term)}",
    "onClick={()=>manageDependencies(r,term)}",
    "onClick={()=>completeTerm(r,term)}",
    "onClick={()=>cancelTerm(r,term)}",
    "onClick={()=>viewHistory(r)}",
    "onClick={()=>editMetadata(r)}",
    "onClick={()=>editTerms(r)}",
    "onClick={()=>publish(r._id)}",
    "onClick={()=>archiveCalendar(r)}",
    "onClick={()=>reopenCalendar(r)}",
    "onClick={()=>onSaveEdit(r)}",
    "onClick={onCancelEdit}",
    "onClick={()=>onSaveMove(r)}",
    "onClick={onCancelMove}",
    "onClick={()=>onEdit(r)}",
    "onClick={()=>onMove(r)}",
    "onClick={()=>onArchive(r)}",
    "onClick={()=>onRestore(r)}"
  ]) assert.equal(source.split(handler).length - 1, 1, "handler must appear exactly once: " + handler);
});
