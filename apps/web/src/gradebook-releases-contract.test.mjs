import test from "node:test";
import assert from "node:assert/strict";
import {
  isCourseResultReleaseEvent,
  isCourseResultReleaseHistory,
  isReleasedCourseResults
} from "./gradebook-releases-contract.mjs";

const eventId = "11111111-1111-4111-8111-111111111111";
const previousId = "22222222-2222-4222-8222-222222222222";
const snapshotId = "33333333-3333-4333-8333-333333333333";
const offering = "course-offering-2026-a";
const first = {
  releaseEventId: eventId,
  courseOfferingId: offering,
  snapshotId,
  sourceHash: "a".repeat(64),
  eventType: "RELEASE",
  idempotencyKey: "44444444-4444-4444-8444-444444444444",
  actorSubjectId: "registrar-1",
  reason: "Registrar approved final results.",
  occurredAt: "2026-12-12T10:00:00.000Z",
  integrityHash: "b".repeat(64)
};
const second = {
  ...first,
  releaseEventId: previousId,
  snapshotId: "55555555-5555-4555-8555-555555555555",
  eventType: "SUPERSEDE",
  previousReleaseEventId: eventId,
  idempotencyKey: "66666666-6666-4666-8666-666666666666",
  reason: "Registrar approved corrected results.",
  occurredAt: "2026-12-12T11:00:00.000Z",
  integrityHash: "c".repeat(64)
};

test("accepts verified-shape immutable release events and rejects malformed provenance", () => {
  assert.equal(isCourseResultReleaseEvent(first, offering), true);
  assert.equal(isCourseResultReleaseEvent(first, "another-offering"), false);
  assert.equal(isCourseResultReleaseEvent({ ...first, integrityHash: "tampered" }, offering), false);
  assert.equal(isCourseResultReleaseEvent({ ...first, previousReleaseEventId: "not-a-uuid" }, offering), false);
  assert.equal(isCourseResultReleaseEvent({ ...first, eventType: "PUBLISH" }, offering), false);
});

test("validates linked release history and pagination chain boundaries", () => {
  assert.equal(isCourseResultReleaseHistory({
    items: [second, first], limit: 50, hasMore: false, nextCursor: null
  }, offering), true);
  assert.equal(isCourseResultReleaseHistory({
    items: [second, { ...first, releaseEventId: "77777777-7777-4777-8777-777777777777" }],
    limit: 50, hasMore: false, nextCursor: null
  }, offering), false);
  assert.equal(isCourseResultReleaseHistory({
    items: [second], limit: 50, hasMore: true, nextCursor: second.releaseEventId
  }, offering), false);
});

test("validates current release state without treating revoked or absent results as released", () => {
  assert.equal(isReleasedCourseResults({
    status: "NOT_RELEASED", courseOfferingId: offering, releaseEventId: null, snapshot: null
  }, offering), true);
  assert.equal(isReleasedCourseResults({
    status: "REVOKED", courseOfferingId: offering, releaseEventId: eventId, snapshot: null
  }, offering), true);
  assert.equal(isReleasedCourseResults({
    status: "RELEASED", courseOfferingId: offering, releaseEventId: eventId, releaseVersion: 2,
    releasedAt: "2026-12-12T10:00:00.000Z", releasedBy: "registrar-1",
    snapshot: {
      snapshotId, courseOfferingId: offering,
      assessmentIds: ["77777777-7777-4777-8777-777777777777"],
      assessmentCount: 1, gradingScheme: null,
      items: [{ enrollmentId: "enrollment-1", weightedPercentage: 72.5 }],
      createdBy: "registrar-1", createdAt: "2026-12-12T09:00:00.000Z",
      sourceHash: "a".repeat(64)
    }
  }, offering), true);
  assert.equal(isReleasedCourseResults({
    status: "RELEASED", courseOfferingId: offering, releaseEventId: eventId, releaseVersion: 0,
    releasedAt: "invalid", releasedBy: "registrar-1",
    snapshot: {
      snapshotId, courseOfferingId: offering,
      assessmentIds: ["77777777-7777-4777-8777-777777777777"],
      assessmentCount: 1, gradingScheme: null,
      items: [{ enrollmentId: "enrollment-1", weightedPercentage: 72.5 }],
      createdBy: "registrar-1", createdAt: "2026-12-12T09:00:00.000Z",
      sourceHash: "a".repeat(64)
    }
  }, offering), false);
});
