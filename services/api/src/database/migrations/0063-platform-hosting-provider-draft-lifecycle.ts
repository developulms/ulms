import { Db } from "mongodb";
import { defineMigration } from "./define-migration";
const COLLECTION="platform_hosting_providers";
export const platformHostingProviderDraftLifecycleMigration=defineMigration({
 version:"0063",name:"platform-hosting-provider-draft-lifecycle",
 async up(database:Db){
  const existing=await database.listCollections({name:COLLECTION},{nameOnly:false}).next();
  if(!existing)throw new Error("Hosting provider registry migration 0062 must be applied before lifecycle expansion.");
  const options=existing.options;
  const schema=options?.validator?.$jsonSchema;
  const currentStatus=schema?.properties?.status?.enum;
  if(options?.validationLevel!=="strict"||options?.validationAction!=="error"||
     schema?.bsonType!=="object"||schema?.additionalProperties!==false||
     !Array.isArray(currentStatus)||currentStatus.length!==2||
     currentStatus[0]!=="active"||currentStatus[1]!=="suspended"){
    throw new Error("Hosting provider lifecycle expansion requires the exact strict 0062 status validator.");
  }
  const validator={
   ...options.validator,
   $jsonSchema:{
    ...schema,
    properties:{
     ...schema.properties,
     status:{...schema.properties.status,enum:["draft","active","suspended","retired"]}
    }
   }
  };
  await database.command({collMod:COLLECTION,validator,validationLevel:"strict",validationAction:"error"});
 }
});
