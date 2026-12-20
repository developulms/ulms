import test from "node:test";
import assert from "node:assert/strict";
import { isDiscussionModerationAction, isDiscussionPost, isDiscussionPostList, isDiscussionThread, isDiscussionThreadList } from "./discussion-contract.mjs";

const thread = { schemaVersion:1,threadId:"thread-1",courseId:"course-1",authorUserId:"teacher-1",role:"instructor",kind:"discussion",visibility:"course_members",title:"Week one questions",createdAt:"2026-12-01T10:00:00Z",status:"open",pinned:false };
const post = { schemaVersion:1,postId:"post-1",threadId:"thread-1",authorUserId:"student-1",body:"How should we approach the reading?",createdAt:"2026-12-01T10:05:00Z",status:"visible" };
const moderation = { schemaVersion:1,actionId:"mod-1",targetId:"post-1",actorUserId:"teacher-1",actorRole:"instructor",action:"hide",currentState:"visible",reason:"Personal data disclosed",actedAt:"2026-12-01T11:00:00Z",auditReference:"audit-1" };

test("validates discussion threads and rejects unsupported or unauthorized shapes",()=>{
 assert.equal(isDiscussionThread(thread),true);
 assert.equal(isDiscussionThread({...thread,kind:"announcement",role:"student"}),false);
 assert.equal(isDiscussionThread({...thread,visibility:"staff_only",role:"student"}),false);
 assert.equal(isDiscussionThread({...thread,postingClosesAt:"2026-11-30T00:00:00Z"}),false);
 assert.equal(isDiscussionThread({...thread,extra:"unexpected"}),false);
});
test("validates posts, bounded plain text and safe reply relationships",()=>{
 assert.equal(isDiscussionPost(post),true);
 assert.equal(isDiscussionPost({...post,parentPostId:"post-1"}),false);
 assert.equal(isDiscussionPost({...post,body:"<script>alert(1)</script>"}),false);
 assert.equal(isDiscussionPost({...post,body:"x".repeat(10001)}),false);
 assert.equal(isDiscussionPost({...post,createdAt:"2026-02-30T10:00:00Z"}),false);
});
test("validates moderation actor, reason, audit reference and legal transition",()=>{
 assert.equal(isDiscussionModerationAction(moderation),true);
 assert.equal(isDiscussionModerationAction({...moderation,actorRole:"student"}),false);
 assert.equal(isDiscussionModerationAction({...moderation,action:"restore",currentState:"visible"}),false);
 assert.equal(isDiscussionModerationAction({...moderation,auditReference:""}),false);
 assert.equal(isDiscussionModerationAction({...moderation,reason:" "}),false);
});
test("validates homogeneous thread and post lists without silently dropping malformed records",()=>{
 assert.equal(isDiscussionThreadList({items:[thread]}),true);
 assert.equal(isDiscussionThreadList({items:[thread,{...thread,threadId:"bad id"}]}),false);
 assert.equal(isDiscussionPostList({items:[post]}),true);
 assert.equal(isDiscussionPostList({items:[post,{...post,postId:"bad id"}]}),false);
 assert.equal(isDiscussionPostList({items:[post],nextCursor:"cursor"}),false);
});
