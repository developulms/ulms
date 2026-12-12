import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  isOfferingStudentAccountLinkList,
  isStudentIdentityLinkMutation
} from "./student-identity-link-contract.mjs";

test("Gradebook exposes permissioned student account-link status and management controls", async () => {
  const source = await readFile(new URL("./GradebookWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(source.includes('"/academic/gradebook/offerings/" + encodeURIComponent(targetOffering) + "/student-account-links"'));
  assert.ok(source.includes('"/academic/gradebook/students/" + encodeURIComponent(action.studentResourceId) + "/identity-links"'));
  assert.ok(source.includes('"/revoke"'));
  assert.ok(source.includes("Manage student account links"));
  assert.ok(source.includes("Link student account"));
  assert.ok(source.includes("Revoke link"));
  assert.ok(source.includes("Exact identity-provider subject ID"));
  assert.ok(source.includes("A revocation reason of at least five characters is required."));
  assert.ok(source.includes("accountLinkLoadSequence.current += 1;"));
  assert.ok(source.includes("setAccountLinkItems([]);"));
});

test("student account-link contract validates offering-bound status without leaking unrelated fields", () => {
  const page = {
    courseOfferingId: "offering-1",
    limit: 200,
    items: [
      { enrollmentId: "enrollment-1", studentResourceId: "11111111-1111-4111-8111-111111111111", subjectId: "subject-1", status: "ACTIVE", linkedAt: "2026-12-12T10:00:00.000Z" },
      { enrollmentId: "enrollment-2", studentResourceId: "22222222-2222-4222-8222-222222222222", subjectId: null, status: "UNLINKED" },
      { enrollmentId: "enrollment-3", studentResourceId: null, subjectId: null, status: "STUDENT_RECORD_MISSING" }
    ]
  };
  assert.equal(isOfferingStudentAccountLinkList(page, "offering-1"), true);
  assert.equal(isOfferingStudentAccountLinkList(page, "offering-2"), false);
  assert.equal(isOfferingStudentAccountLinkList({ ...page, items: [{ ...page.items[0], email: "private@example.test" }] }, "offering-1"), false);
  assert.equal(isOfferingStudentAccountLinkList({ ...page, items: [page.items[0], page.items[0]] }, "offering-1"), false);
});

test("link and revoke responses must match the exact student resource and identity-provider subject", () => {
  const student = "11111111-1111-4111-8111-111111111111";
  const subject = "student-subject-1";
  assert.equal(isStudentIdentityLinkMutation({
    studentResourceId: student, subjectId: subject, status: "ACTIVE", linkedAt: "2026-12-12T10:00:00.000Z"
  }, student, subject, "ACTIVE"), true);
  assert.equal(isStudentIdentityLinkMutation({
    studentResourceId: student, subjectId: "other-subject", status: "ACTIVE", linkedAt: "2026-12-12T10:00:00.000Z"
  }, student, subject, "ACTIVE"), false);
  assert.equal(isStudentIdentityLinkMutation({
    studentResourceId: student, subjectId: subject, status: "REVOKED",
    revokedAt: "2026-12-12T10:00:00.000Z", revokedBy: "registrar-1"
  }, student, subject, "REVOKED"), true);
});
