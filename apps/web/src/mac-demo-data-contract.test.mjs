import test from "node:test";
import assert from "node:assert/strict";
import { isApprovalReference, isDemoDatasetInput, isDemoDatasetInventory } from "./mac-demo-data-contract.mjs";
const id="123e4567-e89b-42d3-a456-426614174000";
const inventory=[{datasetId:id,name:"Synthetic test data",environment:"TEST",enabled:false,hidden:true,recordCount:3}];
const fixture={datasetId:id,name:"Synthetic test data",description:"Fictional test fixtures",environment:"SANDBOX",records:[{fixtureId:"institution-1",entityType:"institution",demoOnly:true,displayName:"Example University",attributes:{code:"DEMO-001",active:true,capacity:10}}]};
test("accepts bounded metadata-only TEST and SANDBOX inventory",()=>assert.equal(isDemoDatasetInventory(inventory),true));
test("rejects malformed, duplicate, production, unsafe or inconsistent inventory fields",()=>{
 for(const bad of [null,{},[{...inventory[0],datasetId:"bad"}],[inventory[0],inventory[0]],[{...inventory[0],environment:"PRODUCTION"}],[{datasetId:id,name:"Missing environment",enabled:false,hidden:true,recordCount:0}],[{...inventory[0],recordCount:-1}],[{...inventory[0],enabled:1}]]) assert.equal(isDemoDatasetInventory(bad),false);
});
test("accepts only synthetic fixture records with bounded scalar attributes",()=>assert.equal(isDemoDatasetInput(fixture),true));
test("rejects non-demo, unsupported entity, duplicate fixture and production fixture data",()=>{
 assert.equal(isDemoDatasetInput({...fixture,environment:"PRODUCTION"}),false);
 assert.equal(isDemoDatasetInput({...fixture,records:[{...fixture.records[0],demoOnly:false}]}),false);
 assert.equal(isDemoDatasetInput({...fixture,records:[...fixture.records,fixture.records[0]]}),false);
 assert.equal(isDemoDatasetInput({...fixture,records:[{...fixture.records[0],entityType:"payment"}]}),false);
 assert.equal(isDemoDatasetInput({...fixture,records:[{...fixture.records[0],attributes:{secret:{value:"x"}}}]}),false);
});
test("approval references must be UUIDs",()=>{
 assert.equal(isApprovalReference({approvalId:id}),true);
 assert.equal(isApprovalReference({approvalId:"not-a-uuid"}),false);
});
