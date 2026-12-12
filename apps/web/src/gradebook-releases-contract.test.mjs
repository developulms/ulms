import test from "node:test";
import assert from "node:assert/strict";
import { isCourseResultReleaseList } from "./gradebook-releases-contract.mjs";

const eventId = "11111111-1111-4111-8111-111111111111";
const snapshotId = "22222222-2222-4222-8222-222222222222";
const valid = {
  items: [{
    releaseEventId: eventId, snapshotId, courseOfferingId: "offering-1",
    status: "released", releasedBy: "registrar-1", releasedAt: "2026-12-12T10:00:00.000Z",
    reason: "Registrar approved final results.", studentCount: 24
  }],
  limit: 100
};

test("accepts bounded release audit batches for the selected offering", () => {
  assert.equal(isCourseResultReleaseList(valid, "offering-1"), true);
});

test("rejects cross-offering, malformed and duplicate release events", () => {
  assert.equal(isCourseResultReleaseList(valid, "offering-2"), false);
  assert.equal(isCourseResultReleaseList({ ...valid, items: [valid.items[0], valid.items[0]] }, "offering-1"), false);
  assert.equal(isCourseResultReleaseList({ ...valid, limit: 200 }, "offering-1"), false);
  assert.equal(isCourseResultReleaseList({ ...valid, items: [{ ...valid.items[0], status: "revoked" }] }, "offering-1"), false);
});

test("requires complete revocation provenance for revoked batches", () => {
  const revoked = {
    ...valid,
    items: [{
      ...valid.items[0], status: "revoked", revokedAt: "2026-12-12T11:00:00.000Z",
      revokedBy: "registrar-2", revocationReason: "Formal academic appeal upheld."
    }]
  };
  assert.equal(isCourseResultReleaseList(revoked, "offering-1"), true);
  assert.equal(isCourseResultReleaseList({
    ...revoked, items: [{ ...revoked.items[0], revocationReason: "" }]
  }, "offering-1"), false);
});
