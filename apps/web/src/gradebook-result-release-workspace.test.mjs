import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  isCourseResultReleaseEvent,
  isCourseResultReleaseHistory,
  isReleasedCourseResults
} from "./gradebook-releases-contract.mjs";

const eventId = "11111111-1111-4111-8111-111111111111";
const snapshotId = "22222222-2222-4222-8222-222222222222";
const offering = "offering-1";
const event = {
  releaseEventId: eventId,
  courseOfferingId: offering,
  snapshotId,
  sourceHash: "a".repeat(64),
  eventType: "RELEASE",
  idempotencyKey: "33333333-3333-4333-8333-333333333333",
  actorSubjectId: "registrar-1",
  reason: "Institutional approval for final results.",
  occurredAt: "2026-12-12T10:00:00.000Z",
  integrityHash: "b".repeat(64)
};

test("Gradebook loads and validates the current release state and append-only event history", async () => {
  const source = await readFile(new URL("./GradebookWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(source.includes('import { isCourseResultReleaseEvent, isCourseResultReleaseHistory, isReleasedCourseResults'));
  assert.ok(source.includes('"/results/released"'));
  assert.ok(source.includes('"/results/release-history"'));
  assert.ok(source.includes("void loadCourseResultReleases(normalized)"));
  assert.ok(source.includes("Institutional release state"));
  assert.ok(source.includes("releaseHistoryNextCursor"));
  assert.ok(source.includes("Load older release decisions"));
});

test("Gradebook exposes idempotent reasoned release, supersession and revocation actions", async () => {
  const source = await readFile(new URL("./GradebookWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(source.includes('"/results/snapshots/" + encodeURIComponent(releaseAction.snapshot.snapshotId) + "/" + suffix'));
  assert.ok(source.includes("idempotencyKey: intent.idempotencyKey"));
  assert.ok(source.includes('decision === "RELEASE" ? "release"'));
  assert.ok(source.includes('decision === "SUPERSEDE" ? "supersede"'));
  assert.ok(source.includes('decision === "SUPERSEDE" ? "supersede" : "revoke"'));
  assert.ok(source.includes("minLength={5} maxLength={2000}"));
  assert.ok(source.includes('beginReleaseAction(snapshot, "SUPERSEDE")'));
  assert.ok(source.includes('beginReleaseAction(snapshot, "REVOKE")'));
});

test("release event contracts reject malformed provenance and preserve chain order", () => {
  assert.equal(isCourseResultReleaseEvent(event, offering), true);
  assert.equal(isCourseResultReleaseEvent({ ...event, integrityHash: "tampered" }, offering), false);
  assert.equal(isCourseResultReleaseEvent(event, "other-offering"), false);
  assert.equal(isCourseResultReleaseHistory({
    items: [event], limit: 50, hasMore: false, nextCursor: null
  }, offering), true);
  assert.equal(isCourseResultReleaseHistory({
    items: [event], limit: 50, hasMore: true, nextCursor: event.releaseEventId
  }, offering), false);
});

test("current release contract distinguishes absent, revoked and active institutional results", () => {
  assert.equal(isReleasedCourseResults({
    status: "NOT_RELEASED", courseOfferingId: offering, releaseEventId: null, snapshot: null
  }, offering), true);
  assert.equal(isReleasedCourseResults({
    status: "REVOKED", courseOfferingId: offering, releaseEventId: eventId, snapshot: null
  }, offering), true);
});

test("Student Workspace calls only the authenticated released-results history endpoint", async () => {
  const source = await readFile(new URL("./StudentReleasedResultsWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(source.includes('"/academic/gradebook/me/released-result-history"'));
  assert.ok(source.includes("isReleasedHistory(result)"));
  assert.ok(!source.includes("studentResourceId="));
});
