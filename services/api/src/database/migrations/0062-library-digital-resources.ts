import { isDeepStrictEqual } from "node:util";
import { Db } from "mongodb";
import { defineMigration } from "./define-migration";

const digitalResourceValidator = {
  $jsonSchema: {
    bsonType:"object",
    required:["_id","tenantId","catalogRecordId","title","description","resourceUrl","accessLevel","allowedRoles","licenceName","licenceExpiresAt","status","createdBy","updatedBy","createdAt","updatedAt"],
    additionalProperties:false,
    properties:{
      _id:{bsonType:"string",minLength:36,maxLength:36},
      tenantId:{bsonType:"string",minLength:2,maxLength:128},
      catalogRecordId:{bsonType:"string",minLength:36,maxLength:36},
      title:{bsonType:"string",minLength:2,maxLength:200},
      description:{bsonType:"string",maxLength:3000},
      resourceUrl:{bsonType:"string",minLength:9,maxLength:2048,pattern:"^https://"},
      accessLevel:{enum:["open","institutional","roles"]},
      allowedRoles:{bsonType:"array",maxItems:30,uniqueItems:true,items:{bsonType:"string",minLength:2,maxLength:64,pattern:"^[a-z][a-z0-9._:-]+$"}},
      licenceName:{bsonType:"string",minLength:2,maxLength:160},
      licenceExpiresAt:{bsonType:["date","null"]},
      status:{enum:["active","suspended","archived"]},
      createdBy:{bsonType:"string",minLength:1,maxLength:128},
      updatedBy:{bsonType:"string",minLength:1,maxLength:128},
      createdAt:{bsonType:"date"},
      updatedAt:{bsonType:"date"}
    }
  }
};
export const libraryDigitalResourcesMigration=defineMigration({
  version:"0062",
  name:"create-tenant-library-digital-resources",
  async up(database:Db){
    const catalog=await database.listCollections({name:"library_catalog"},{nameOnly:false}).next();
    if(!catalog?.options?.validator||catalog.options.validationLevel!=="strict"||catalog.options.validationAction!=="error"){
      throw new Error("Digital resource migration requires the strict library catalog migration first.");
    }
    const existing=await database.listCollections({name:"library_digital_resources"},{nameOnly:false}).next();
    if(!existing) await database.createCollection("library_digital_resources",{validator:digitalResourceValidator,validationLevel:"strict",validationAction:"error"});
    else if(!existing.options?.validator||!isDeepStrictEqual(existing.options.validator,digitalResourceValidator)||
      existing.options.validationLevel!=="strict"||existing.options.validationAction!=="error"){
      throw new Error("Digital resources require the exact strict schema validator; existing collection was not modified.");
    }
    const collection=database.collection("library_digital_resources");
    await collection.createIndex({tenantId:1,catalogRecordId:1,resourceUrl:1},{name:"uq_library_digital_resource_catalog_url",unique:true});
    await collection.createIndex({tenantId:1,status:1,accessLevel:1,title:1,_id:1},{name:"ix_library_digital_resource_access_title"});
    await collection.createIndex({tenantId:1,allowedRoles:1,status:1,licenceExpiresAt:1},{name:"ix_library_digital_resource_role_licence"});
  }
});
