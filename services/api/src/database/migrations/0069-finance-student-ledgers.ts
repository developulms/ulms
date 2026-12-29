import { defineMigration } from "./define-migration";

const validator = {$jsonSchema:{bsonType:"object",required:["_id","tenantId","accountId","currency","entries","balanceMinor","revision","createdAt","updatedAt"],additionalProperties:false,properties:{
  _id:{bsonType:"string",minLength:1,maxLength:128},tenantId:{bsonType:"string",minLength:1,maxLength:128},
  accountId:{bsonType:"string",minLength:1,maxLength:128},currency:{bsonType:"string",pattern:"^[A-Z]{3}$"},
  entries:{bsonType:"array",minItems:1,maxItems:500,items:{bsonType:"object",required:["entryId","tenantId","accountId","currency","direction","amountMinor","sourceType","sourceId","idempotencyKey","effectiveAt","recordedAt","actorId","reason"],additionalProperties:false,properties:{
    entryId:{bsonType:"string",minLength:1,maxLength:128},tenantId:{bsonType:"string",minLength:1,maxLength:128},accountId:{bsonType:"string",minLength:1,maxLength:128},
    currency:{bsonType:"string",pattern:"^[A-Z]{3}$"},direction:{enum:["debit","credit"]},amountMinor:{bsonType:["int","long"],minimum:1},
    sourceType:{enum:["fee_charge","payment","scholarship","waiver","adjustment","refund","reversal"]},sourceId:{bsonType:"string",minLength:1,maxLength:128},
    idempotencyKey:{bsonType:"string",minLength:1,maxLength:128},effectiveAt:{bsonType:"string"},recordedAt:{bsonType:"string"},
    actorId:{bsonType:"string",minLength:1,maxLength:128},reason:{bsonType:"string",minLength:1,maxLength:500},reversesEntryId:{bsonType:"string",minLength:1,maxLength:128}
  }}},
  balanceMinor:{bsonType:["int","long"]},revision:{bsonType:["int","long"],minimum:1},createdAt:{bsonType:"date"},updatedAt:{bsonType:"date"}
}}};

export const financeStudentLedgersMigration = defineMigration({version:"0069",name:"create-tenant-student-account-ledgers",async up(database){
  const existing=await database.listCollections({name:"finance_student_ledgers"},{nameOnly:false}).next();
  if(!existing) await database.createCollection("finance_student_ledgers",{validator,validationLevel:"strict",validationAction:"error"});
  else if(JSON.stringify(existing.options?.validator)!==JSON.stringify(validator)||existing.options?.validationLevel!=="strict"||existing.options?.validationAction!=="error") throw new Error("Student ledgers require the expected strict schema validator; existing collection was not modified.");
  const ledgers=database.collection("finance_student_ledgers");
  await ledgers.createIndex({tenantId:1,accountId:1},{unique:true,name:"uq_finance_student_ledger_account"});
  await ledgers.createIndex({tenantId:1,"entries.idempotencyKey":1},{unique:true,name:"uq_finance_student_ledger_idempotency"});
  await ledgers.createIndex({tenantId:1,updatedAt:-1,accountId:1},{name:"ix_finance_student_ledger_updated"});
}});
