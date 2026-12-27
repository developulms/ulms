const test=require("node:test");
const assert=require("node:assert/strict");
const {platformHostingProviderRegistryMigration}=require("../dist/database/migrations/0062-platform-hosting-provider-registry");
const {ULMS_MIGRATIONS}=require("../dist/database/migrations/registry");
function fakeDatabase(existing=null){
 const calls={created:[],indexes:[]};
 return {calls,listCollections:()=>({next:async()=>existing}),createCollection:async(name,options)=>calls.created.push({name,options}),collection:name=>({createIndex:async(keys,options)=>calls.indexes.push({name,keys,options})})};
}
test("hosting provider registry migration follows MAC deployment migration 0061",()=>{
 const previous=ULMS_MIGRATIONS.findIndex(x=>x.version==="0061"),current=ULMS_MIGRATIONS.findIndex(x=>x.version==="0062");
 assert.equal(platformHostingProviderRegistryMigration.version,"0062");assert.equal(current,previous+1);
 assert.equal(ULMS_MIGRATIONS[current].checksum,platformHostingProviderRegistryMigration.checksum);
});
test("migration creates a strict secret-reference-only provider registry and indexes",async()=>{
 const db=fakeDatabase();await platformHostingProviderRegistryMigration.up(db);
 assert.equal(db.calls.created.length,1);const c=db.calls.created[0];
 assert.equal(c.name,"platform_hosting_providers");assert.equal(c.options.validationLevel,"strict");assert.equal(c.options.validationAction,"error");
 const schema=c.options.validator.$jsonSchema;assert.equal(schema.additionalProperties,false);assert.ok(schema.required.includes("credentialRef"));
 assert.equal(schema.properties.credentialRef.pattern,"^(vault|secret)://[A-Za-z0-9][A-Za-z0-9._/-]{0,190}$");
 assert.deepEqual(db.calls.indexes.map(x=>x.options.name),["uq_platform_hosting_provider_id","ix_platform_hosting_provider_inventory"]);
 assert.equal(db.calls.indexes[0].options.unique,true);
});
test("migration fails closed when an existing collection has validator drift",async()=>{
 const db=fakeDatabase({options:{validationLevel:"strict",validationAction:"error",validator:{drifted:true}}});
 await assert.rejects(platformHostingProviderRegistryMigration.up(db),/exact strict validator/);assert.equal(db.calls.indexes.length,0);
});
