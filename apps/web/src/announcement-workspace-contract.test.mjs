import test from "node:test";
import assert from "node:assert/strict";
import { validateAnnouncementListResponse } from "./announcement-workspace-contract.mjs";
const tenantId="tenant-a", stamp="2026-12-20T10:00:00.000Z";
const row={id:"notice-1",tenantId,title:"Registration",body:"Registration opens Monday.",visibility:"INTERNAL",audience:[{kind:"TENANT",tenantId}],status:"DRAFT",version:1,createdBy:"operator-1",createdAt:stamp,updatedAt:stamp,publishAt:null,publishedAt:null,withdrawnAt:null};
const page={limit:25,offset:0,total:1,hasMore:false};
test("accepts tenant-owned announcement page and freezes returned records",()=>{
 const result=validateAnnouncementListResponse({items:[row],page},tenantId);
 assert.equal(result.items[0].id,"notice-1"); assert.equal(Object.isFrozen(result.items),true);
});
test("rejects cross-tenant records and malformed pagination",()=>{
 assert.throws(()=>validateAnnouncementListResponse({items:[{...row,tenantId:"tenant-b"}],page},tenantId),/another tenant/);
 assert.throws(()=>validateAnnouncementListResponse({items:[],page:{...page,limit:500}},tenantId),/pagination/);
});
test("requires lifecycle evidence for published and withdrawn notices",()=>{
 assert.throws(()=>validateAnnouncementListResponse({items:[{...row,status:"PUBLISHED"}],page},tenantId),/lifecycle evidence/);
 assert.throws(()=>validateAnnouncementListResponse({items:[{...row,status:"WITHDRAWN"}],page},tenantId),/lifecycle evidence/);
});

test("rejects cross-tenant audience scopes and duplicate audience targets",()=>{
 const foreign={...row,audience:[{kind:"ROLE",tenantId:"tenant-b",targetId:"STUDENT"}]};
 const duplicate={...row,audience:[{kind:"ROLE",tenantId,targetId:"STUDENT"},{kind:"ROLE",tenantId,targetId:"STUDENT"}]};
 assert.throws(()=>validateAnnouncementListResponse({items:[foreign],page},tenantId),/audience belongs to another tenant/);
 assert.throws(()=>validateAnnouncementListResponse({items:[duplicate],page},tenantId),/duplicate scopes/);
});
test("rejects public notices with non-tenant audience scopes",()=>{
 const invalid={...row,visibility:"PUBLIC",audience:[{kind:"ROLE",tenantId,targetId:"STUDENT"}]};
 assert.throws(()=>validateAnnouncementListResponse({items:[invalid],page},tenantId),/Public announcement audience/);
});
test("accepts department and campus audience scopes within the active tenant",()=>{
 const result=validateAnnouncementListResponse({items:[{...row,audience:[{kind:"DEPARTMENT",tenantId,targetId:"SCIENCE"},{kind:"CAMPUS",tenantId,targetId:"NORTH"}]}],page},tenantId);
 assert.equal(result.items[0].audience.length,2);
});

import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

test("announcement workspace exposes tenant-safe audience scope selectors", async()=>{
 const source=await readFile(fileURLToPath(new URL("./AnnouncementWorkspace.tsx",import.meta.url)),"utf8");
 for(const kind of ["ROLE","COHORT","USER","DEPARTMENT","CAMPUS","TENANT"]) assert.ok(source.includes('value="'+kind+'"'),kind+" selector must be available");
 assert.match(source,/kind:audienceKind,tenantId,targetId:targetId\.trim\(\)/);
 assert.match(source,/audienceKind==="TENANT"\|\|visibility==="PUBLIC"/);
});

test("announcement register search is labelled, filters visible rows, announces counts and can be cleared",async()=>{
 const source=await readFile(fileURLToPath(new URL("./AnnouncementWorkspace.tsx",import.meta.url)),"utf8");
 assert.ok(source.includes('aria-label="Search announcements" type="search"'));
 assert.ok(source.includes("const visibleItems=items.filter"));
 assert.ok(source.includes("Showing ${visibleItems.length} of ${items.length} announcements"));
 assert.ok(source.includes('onClick={()=>setSearch("")}>Clear search</button>'));
 assert.ok(source.includes("No matching announcements"));
 assert.ok(source.includes("{visibleItems.map(item=><tr key={item.id}>"));
});
