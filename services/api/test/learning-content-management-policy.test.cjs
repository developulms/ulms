const test = require("node:test");
const assert = require("node:assert/strict");
const { createLearningContentVersion, transitionLearningContent } = require("../dist/learning/content-management-policy");

const base = {
  contentId: "content-1", courseOfferingId: "offering-1", version: 1,
  contentType: "document", title: "Course handbook", description: "Current course handbook",
  sourceRef: "object-store:tenant-1:content-1:v1", mimeType: "application/pdf",
  byteLength: 1024, checksumSha256: "a".repeat(64), audience: "enrolled_learners",
  createdBy: "instructor-1", createdAt: "2026-12-21T10:00:00.000Z"
};
const now = "2026-12-21T11:00:00.000Z";

test("creates immutable tenant-scoped metadata draft with version and checksum", () => {
  const item = createLearningContentVersion(base);
  assert.equal(item.status, "draft");
  assert.equal(item.version, 1);
  assert.equal(item.checksumSha256, "a".repeat(64));
  assert.equal(Object.isFrozen(item), true);
});

test("supports a safe HTTPS link without file metadata", () => {
  const item = createLearningContentVersion({
    ...base, contentType: "link", sourceRef: "external-link-1",
    externalUrl: "https://university.example.edu/resources/guide",
    mimeType: undefined, byteLength: undefined, checksumSha256: undefined
  });
  assert.equal(item.externalUrl, "https://university.example.edu/resources/guide");
  assert.equal(item.status, "draft");
});

test("rejects unsafe URLs, unsupported properties and malformed file metadata", () => {
  assert.throws(() => createLearningContentVersion({
    ...base, contentType: "link", externalUrl: "javascript:alert(1)",
    mimeType: undefined, byteLength: undefined, checksumSha256: undefined
  }), TypeError);
  assert.throws(() => createLearningContentVersion({ ...base, unexpected: true }), TypeError);
  assert.throws(() => createLearningContentVersion({ ...base, checksumSha256: "bad" }), TypeError);
  assert.throws(() => createLearningContentVersion({ ...base, byteLength: 0 }), TypeError);
  assert.throws(() => createLearningContentVersion({ ...base, contentType: "video", mimeType: "application/pdf" }), TypeError);
});

test("requires explicit publish permission and only publishes drafts", () => {
  const draft = createLearningContentVersion(base);
  assert.deepEqual(transitionLearningContent(draft, "publish", "reviewer-1", [], now), {
    allowed: false, code: "PERMISSION_REQUIRED"
  });
  const result = transitionLearningContent(draft, "publish", "reviewer-1", ["learning.content.publish"], now);
  assert.equal(result.allowed, true);
  if (result.allowed) {
    assert.equal(result.content.status, "published");
    assert.equal(result.content.publishedBy, "reviewer-1");
    assert.equal(Object.isFrozen(result.content), true);
    assert.deepEqual(transitionLearningContent(result.content, "publish", "reviewer-1", ["learning.content.publish"], now), {
      allowed: false, code: "INVALID_TRANSITION"
    });
  }
});

test("archives only published content with permission and a reason", () => {
  const draft = createLearningContentVersion(base);
  const published = transitionLearningContent(draft, "publish", "reviewer-1", ["learning.content.publish"], now);
  assert.equal(published.allowed, true);
  if (!published.allowed) return;
  assert.deepEqual(transitionLearningContent(published.content, "archive", "reviewer-1", ["learning.content.archive"], now), {
    allowed: false, code: "REASON_REQUIRED"
  });
  const archived = transitionLearningContent(published.content, "archive", "reviewer-1", ["learning.content.archive"], now, "Replaced by the new approved handbook.");
  assert.equal(archived.allowed, true);
  if (archived.allowed) {
    assert.equal(archived.content.status, "archived");
    assert.equal(archived.content.archiveReason, "Replaced by the new approved handbook.");
  }
});

test("rejects timestamps before creation/publication and malformed actors", () => {
  const draft = createLearningContentVersion(base);
  assert.deepEqual(transitionLearningContent(draft, "publish", "bad actor", ["learning.content.publish"], now), {
    allowed: false, code: "INVALID_INPUT"
  });
  assert.deepEqual(transitionLearningContent(draft, "publish", "reviewer-1", ["learning.content.publish"], "2026-12-21T09:00:00.000Z"), {
    allowed: false, code: "INVALID_INPUT"
  });
});


test("rejects proxy-backed learning content records and permission arrays before traps execute",()=>{
 let trapCalls=0;
 const hostileInput=new Proxy(base,{getPrototypeOf(){trapCalls+=1;throw new Error("content prototype trap");}});
 assert.throws(()=>createLearningContentVersion(hostileInput),TypeError);
 assert.equal(trapCalls,0);
 const draft=createLearningContentVersion(base);
 const hostileCurrent=new Proxy(draft,{ownKeys(){trapCalls+=1;throw new Error("current keys trap");}});
 assert.deepEqual(transitionLearningContent(hostileCurrent,"publish","reviewer-1",["learning.content.publish"],now),{allowed:false,code:"INVALID_INPUT"});
 assert.equal(trapCalls,0);
 const hostilePermissions=new Proxy(["learning.content.publish"],{getPrototypeOf(){trapCalls+=1;throw new Error("permission prototype trap");}});
 assert.deepEqual(transitionLearningContent(draft,"publish","reviewer-1",hostilePermissions,now),{allowed:false,code:"INVALID_INPUT"});
 assert.equal(trapCalls,0);
});


test("rejects inconsistent persisted publish/archive lifecycle evidence",()=>{
 const draft=createLearningContentVersion(base);
 const invalidPublished={...draft,status:"published",publishedBy:"reviewer-1",publishedAt:"not-a-date"};
 assert.deepEqual(transitionLearningContent(invalidPublished,"archive","reviewer-1",["learning.content.archive"],now,"Replaced by the approved handbook."),{allowed:false,code:"INVALID_INPUT"});
 const strayDraft={...draft,publishedBy:"reviewer-1"};
 assert.deepEqual(transitionLearningContent(strayDraft,"publish","reviewer-1",["learning.content.publish"],now),{allowed:false,code:"INVALID_INPUT"});
 const published=transitionLearningContent(draft,"publish","reviewer-1",["learning.content.publish"],now);
 assert.equal(published.allowed,true);
 if(published.allowed){
  const invalidArchive={...published.content,status:"archived",archivedBy:"reviewer-1",archivedAt:"2026-12-21T10:30:00.000Z",archiveReason:"Replaced by the approved handbook."};
  assert.deepEqual(transitionLearningContent(invalidArchive,"publish","reviewer-1",["learning.content.publish"],now),{allowed:false,code:"INVALID_INPUT"});
 }
});
