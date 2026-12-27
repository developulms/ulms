const test=require("node:test");
const assert=require("node:assert/strict");
const {platformHostingProviderDraftLifecycleMigration}=require("../dist/database/migrations/0063-platform-hosting-provider-draft-lifecycle");
const {ULMS_MIGRATIONS}=require("../dist/database/migrations/registry");
test("migration 0063 follows provider registry migration 0062",()=>{const previous=ULMS_MIGRATIONS.findIndex(x=>x.version==="0062"),current=ULMS_MIGRATIONS.findIndex(x=>x.version==="0063");assert.equal(platformHostingProviderDraftLifecycleMigration.version,"0063");assert.equal(current,previous+1);assert.equal(ULMS_MIGRATIONS[current].checksum,platformHostingProviderDraftLifecycleMigration.checksum);});
test("migration expands only the strict 0062 provider status enum",async()=>{
 const prior={validator:{$jsonSchema:{bsonType:"object",additionalProperties:false,required:["_id","status"],properties:{_id:{bsonType:"string"},status:{bsonType:"string",enum:["active","suspended"]},credentialRef:{bsonType:"string"}}}},validationLevel:"strict",validationAction:"error"};
 let command;
 const db={listCollections:()=>({next:async()=>({options:prior})}),command:async value=>{command=value;return {ok:1};}};
 await platformHostingProviderDraftLifecycleMigration.up(db);
 assert.equal(command.collMod,"platform_hosting_providers");
 assert.deepEqual(command.validator.$jsonSchema.properties.status.enum,["draft","active","suspended","retired"]);
 assert.deepEqual(command.validator.$jsonSchema.properties.credentialRef,prior.validator.$jsonSchema.properties.credentialRef);
 assert.equal(command.validationLevel,"strict");assert.equal(command.validationAction,"error");
});
test("migration fails closed for missing or drifted registry",async()=>{
 const missing={listCollections:()=>({next:async()=>null})};
 await assert.rejects(platformHostingProviderDraftLifecycleMigration.up(missing),/0062 must be applied/);
 const drift={listCollections:()=>({next:async()=>({options:{validationLevel:"strict",validationAction:"error",validator:{$jsonSchema:{bsonType:"object",additionalProperties:false,properties:{status:{enum:["enabled"]}}}}}})}),command:async()=>assert.fail("must not modify drifted schema")};
 await assert.rejects(platformHostingProviderDraftLifecycleMigration.up(drift),/exact strict 0062/);
});
