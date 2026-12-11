import test from "node:test";
import assert from "node:assert/strict";
import { discoverReleasedSnapshots } from "./released-results-discovery.mjs";
const snap=(id,course,date,scheme,grades)=>({snapshotId:id,courseOfferingId:course,release:{releasedAt:date},gradingScheme:scheme?{name:scheme}:null,items:grades.map(grade=>({grade}))});
const records=[snap("snap-a","course-100","2026-03-01T10:00:00Z","Standard",["A"]),snap("snap-b","course-200","2026-04-01T10:00:00Z","Honours",["B+"]),snap("snap-c","course-300","2026-02-01T10:00:00Z","Standard",["C"])];
test("blank search returns newest-first snapshots",()=>assert.deepEqual(discoverReleasedSnapshots(records).map(x=>x.snapshotId),["snap-b","snap-a","snap-c"]));
test("search covers course, scheme, snapshot ID and grade case-insensitively",()=>{
 assert.deepEqual(discoverReleasedSnapshots(records,"COURSE-100").map(x=>x.snapshotId),["snap-a"]);
 assert.deepEqual(discoverReleasedSnapshots(records,"honours").map(x=>x.snapshotId),["snap-b"]);
 assert.deepEqual(discoverReleasedSnapshots(records,"SNAP-C").map(x=>x.snapshotId),["snap-c"]);
 assert.deepEqual(discoverReleasedSnapshots(records,"b+").map(x=>x.snapshotId),["snap-b"]);
});
test("oldest-first and combined filtering work",()=>{
 assert.deepEqual(discoverReleasedSnapshots(records,"","oldest").map(x=>x.snapshotId),["snap-c","snap-a","snap-b"]);
 assert.deepEqual(discoverReleasedSnapshots(records,"standard","oldest").map(x=>x.snapshotId),["snap-c","snap-a"]);
});
test("unknown sort falls back to newest and no matches return empty",()=>{
 assert.deepEqual(discoverReleasedSnapshots(records,"","invalid").map(x=>x.snapshotId),["snap-b","snap-a","snap-c"]);
 assert.deepEqual(discoverReleasedSnapshots(records,"missing"),[]);
});
test("source records remain unchanged and equal timestamps preserve source order",()=>{
 const tied=[snap("first","c-1","2026-01-01T00:00:00Z","",[]),snap("second","c-2","2026-01-01T00:00:00Z","",[])],before=JSON.stringify(tied);
 assert.deepEqual(discoverReleasedSnapshots(tied).map(x=>x.snapshotId),["first","second"]);
 assert.equal(JSON.stringify(tied),before);
});
