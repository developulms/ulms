const test = require("node:test");
const assert = require("node:assert/strict");
const {
  createDiscussionThread, createDiscussionPost, createDiscussionModerationAction
} = require("../dist/learning/discussion-policy");
const thread = {
  threadId: "thread-1", courseId: "course-1", authorUserId: "teacher-1", role: "instructor",
  kind: "discussion", visibility: "course_members", title: "Week one questions",
  createdAt: "2026-12-01T10:00:00Z"
};
const post = {
  postId: "post-1", threadId: "thread-1", authorUserId: "student-1",
  body: "How should we approach the reading?", createdAt: "2026-12-01T10:05:00Z"
};
test("creates immutable course discussion and staff announcements", () => {
  const value = createDiscussionThread(thread);
  assert.equal(value.status, "open");
  assert.ok(Object.isFrozen(value));
  assert.equal(createDiscussionThread({ ...thread, kind: "announcement" }).kind, "announcement");
});
test("rejects student announcements, staff-only access and unsafe titles", () => {
  assert.throws(() => createDiscussionThread({ ...thread, role: "student", kind: "announcement" }), TypeError);
  assert.throws(() => createDiscussionThread({ ...thread, role: "student", visibility: "staff_only" }), TypeError);
  assert.throws(() => createDiscussionThread({ ...thread, title: "<img src=x>" }), TypeError);
  assert.throws(() => createDiscussionThread({ ...thread, postingClosesAt: "2026-11-30T00:00:00Z" }), TypeError);
});
test("creates bounded plain-text posts and replies", () => {
  const value = createDiscussionPost(post);
  assert.equal(value.status, "visible");
  assert.ok(Object.isFrozen(value));
  assert.equal(createDiscussionPost({ ...post, postId: "post-2", parentPostId: "post-1" }).parentPostId, "post-1");
});
test("rejects unsafe, empty, oversized and self-referential posts", () => {
  assert.throws(() => createDiscussionPost({ ...post, body: "<script>alert(1)</script>" }), TypeError);
  assert.throws(() => createDiscussionPost({ ...post, body: " " }), TypeError);
  assert.throws(() => createDiscussionPost({ ...post, body: "x".repeat(10001) }), TypeError);
  assert.throws(() => createDiscussionPost({ ...post, parentPostId: "post-1" }), TypeError);
  assert.throws(() => createDiscussionPost({ ...post, createdAt: "2026-02-30T10:00:00Z" }), TypeError);
});
test("moderation requires staff role, legal transition, reason and audit reference", () => {
  const action = createDiscussionModerationAction({
    actionId: "mod-1", targetId: "post-1", actorUserId: "teacher-1", actorRole: "instructor",
    action: "hide", currentState: "visible", reason: "Personal data disclosed",
    actedAt: "2026-12-01T11:00:00Z", auditReference: "audit-1"
  });
  assert.equal(action.action, "hide");
  assert.ok(Object.isFrozen(action));
  assert.throws(() => createDiscussionModerationAction({
    actionId: "mod-2", targetId: "post-1", actorUserId: "student-1", actorRole: "student",
    action: "hide", currentState: "visible", reason: "Reason", actedAt: "2026-12-01T11:00:00Z", auditReference: "audit-2"
  }), TypeError);
  assert.throws(() => createDiscussionModerationAction({
    actionId: "mod-3", targetId: "post-1", actorUserId: "teacher-1", actorRole: "instructor",
    action: "restore", currentState: "visible", reason: "Reason", actedAt: "2026-12-01T11:00:00Z", auditReference: "audit-3"
  }), TypeError);
});
