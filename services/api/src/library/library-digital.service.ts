import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import type { Filter } from "mongodb";
import { MongoService } from "../database/mongo.service";
import { AuthorizationService } from "../authorization/authorization.service";
import { OutboxWriter } from "../events/outbox-writer";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollection } from "../tenancy/tenant-mongo-collection";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import { LibraryCatalogRecord } from "./library.types";
import { CreateLibraryDigitalResourceInput, LibraryDigitalResource } from "./library-digital.types";

const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const ROLE = /^[a-z][a-z0-9._:-]{1,63}$/;
function exactInput(input: unknown): asserts input is CreateLibraryDigitalResourceInput {
  if (!input || typeof input !== "object" || Array.isArray(input) ||
      (Object.getPrototypeOf(input) !== Object.prototype && Object.getPrototypeOf(input) !== null)) {
    throw new BadRequestException("A digital resource object is required.");
  }
  const allowed = ["catalogRecordId", "title", "description", "resourceUrl", "accessLevel",
    "allowedRoles", "licenceName", "licenceExpiresAt"];
  const value: Record<string, unknown> = Object.create(null);
  for (const key of Reflect.ownKeys(input)) {
    if (typeof key !== "string" || !allowed.includes(key)) {
      throw new BadRequestException("Unsupported digital resource fields were supplied.");
    }
    const descriptor = Object.getOwnPropertyDescriptor(input, key);
    if (!descriptor || descriptor.enumerable !== true ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
      throw new BadRequestException("Digital resource fields must be own enumerable data properties.");
    }
    value[key] = descriptor.value;
  }
  if (typeof value.catalogRecordId !== "string" || !ID.test(value.catalogRecordId)) {
    throw new BadRequestException("A valid catalog record identifier is required.");
  }
  if (typeof value.title !== "string" || value.title.trim().length < 2 ||
      value.title !== value.title.trim() || value.title.length > 200) {
    throw new BadRequestException("Digital resource title must be trimmed text up to 200 characters.");
  }
  if (typeof value.description !== "string" || value.description !== value.description.trim() ||
      value.description.length > 3000) {
    throw new BadRequestException("Digital resource description must be trimmed text up to 3,000 characters.");
  }
  if (typeof value.resourceUrl !== "string" || value.resourceUrl.length > 2048) {
    throw new BadRequestException("A valid HTTPS resource URL is required.");
  }
  try {
    const url = new URL(value.resourceUrl);
    if (url.protocol !== "https:" || !url.hostname || url.username || url.password ||
        url.hostname === "localhost" || url.hostname.endsWith(".localhost")) throw new Error("invalid");
  } catch {
    throw new BadRequestException("Digital resource URLs must use HTTPS, a non-local host and no embedded credentials.");
  }
  if (!["open", "institutional", "roles"].includes(String(value.accessLevel))) {
    throw new BadRequestException("Unsupported digital resource access level.");
  }
  const roles = value.allowedRoles === undefined ? [] : value.allowedRoles;
  if (!Array.isArray(roles) || Object.getPrototypeOf(roles) !== Array.prototype || roles.length > 30 ||
      Reflect.ownKeys(roles).length !== roles.length + 1 ||
      roles.some(role => typeof role !== "string" || !ROLE.test(role)) ||
      new Set(roles).size !== roles.length) {
    throw new BadRequestException("Allowed roles must be a unique list of up to 30 valid role codes.");
  }
  if (value.accessLevel === "roles" && roles.length === 0) {
    throw new BadRequestException("Role-restricted resources require at least one allowed role.");
  }
  if (value.accessLevel !== "roles" && roles.length > 0) {
    throw new BadRequestException("Allowed roles are valid only for role-restricted resources.");
  }
  if (typeof value.licenceName !== "string" || value.licenceName.trim().length < 2 ||
      value.licenceName !== value.licenceName.trim() || value.licenceName.length > 160) {
    throw new BadRequestException("A valid licence name is required.");
  }
  if (value.licenceExpiresAt !== undefined) {
    if (typeof value.licenceExpiresAt !== "string" ||
        !/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}\\.\\d{3}Z$/.test(value.licenceExpiresAt) ||
        !Number.isFinite(Date.parse(value.licenceExpiresAt)) ||
        new Date(value.licenceExpiresAt).toISOString() !== value.licenceExpiresAt ||
        Date.parse(value.licenceExpiresAt) <= Date.now()) {
      throw new BadRequestException("Licence expiry must be a future canonical UTC timestamp.");
    }
  }
}
@Injectable()
export class LibraryDigitalService {
  constructor(private readonly mongo: MongoService, private readonly tenant: TenantContextService,
    private readonly auth: AuthorizationService, private readonly outbox: OutboxWriter,
    private readonly collections: TenantMongoCollectionFactory) {}
  private get resources(): TenantMongoCollection<LibraryDigitalResource> {
    return this.collections.forCollection<LibraryDigitalResource>("library_digital_resources");
  }
  private get catalog(): TenantMongoCollection<LibraryCatalogRecord> {
    return this.collections.forCollection<LibraryCatalogRecord>("library_catalog");
  }
  async create(input: CreateLibraryDigitalResourceInput) {
    exactInput(input);
    const context = this.tenant.require();
    this.auth.assertCurrentAllowed({type:"library-digital-resource",tenantId:context.tenantId},
      "library.digital-resource.manage",{requiredPermissions:["library.digital-resource.manage"]});
    return this.mongo.withTransaction(async session => {
      const record = await this.catalog.findOne({_id:input.catalogRecordId,status:"active"},session);
      if (!record || record.materialType !== "digital") throw new NotFoundException("An active digital catalog record in this tenant is required.");
      const now = new Date();
      const resource: LibraryDigitalResource = {
        _id: randomUUID(), tenantId: context.tenantId, catalogRecordId: record._id,
        title: input.title, description: input.description, resourceUrl: input.resourceUrl,
        accessLevel: input.accessLevel, allowedRoles: [...(input.allowedRoles ?? [])],
        licenceName: input.licenceName, licenceExpiresAt: input.licenceExpiresAt ? new Date(input.licenceExpiresAt) : null,
        status:"active", createdBy:context.subjectId, updatedBy:context.subjectId, createdAt:now, updatedAt:now
      };
      try { await this.resources.insertOne(resource,session); }
      catch(error) {
        if(error && typeof error==="object" && "code" in error && error.code===11000) throw new ConflictException("This digital resource is already registered for the catalog record.");
        throw error;
      }
      await this.outbox.append({eventType:"library.digital-resource.created",schemaVersion:1,
        aggregateType:"library-digital-resource",aggregateId:resource._id,
        payload:{catalogRecordId:record._id,accessLevel:resource.accessLevel,licenceName:resource.licenceName}},session);
      return resource;
    });
  }
  async list(input:{catalogRecordId?:string;query?:string;limit?:string}={}) {
    const context=this.tenant.require();
    this.auth.assertCurrentAllowed({type:"library-digital-resource-list",tenantId:context.tenantId},
      "library.digital-resource.read",{requiredPermissions:["library.digital-resource.read"]});
    const limit=input.limit===undefined?50:Number(input.limit);
    if(!Number.isInteger(limit)||limit<1||limit>100)throw new BadRequestException("Limit must be from 1 to 100.");
    const filter:Filter<LibraryDigitalResource>={status:"active"};
    if(input.catalogRecordId!==undefined) {
      if(!ID.test(input.catalogRecordId))throw new BadRequestException("A valid catalog record identifier is required.");
      filter.catalogRecordId=input.catalogRecordId;
    }
    if(input.query!==undefined) {
      if(typeof input.query!=="string"||input.query.trim().length<1||input.query.length>120)throw new BadRequestException("Search query must contain 1–120 characters.");
      const escaped=input.query.trim().replace(/[.*+?^$()|[\]\\]/g,"\\$&");
      filter.$or=[{title:{$regex:escaped,$options:"i"}},{description:{$regex:escaped,$options:"i"}},{licenceName:{$regex:escaped,$options:"i"}}];
    }
    const items=await this.resources.find(filter).sort({title:1,_id:1}).limit(limit).toArray();
    return {items,limit};
  }
  async listAvailable(rawLimit?:string) {
    const context=this.tenant.require();
    this.auth.assertCurrentAllowed({type:"library-digital-resource-access",tenantId:context.tenantId},
      "library.digital-resource.access",{requiredPermissions:["library.digital-resource.access"]});
    const principal=context.principal;
    const roles=principal&&Array.isArray(principal.roles)?principal.roles:[];
    const limit=rawLimit===undefined?50:Number(rawLimit);
    if(!Number.isInteger(limit)||limit<1||limit>100)throw new BadRequestException("Limit must be from 1 to 100.");
    const now=new Date();
    const accessFilter:Filter<LibraryDigitalResource>=roles.length?{
      $or:[{accessLevel:{$in:["open","institutional"]}},{accessLevel:"roles",allowedRoles:{$in:roles}}]
    }:{accessLevel:{$in:["open","institutional"]}};
    const filter:Filter<LibraryDigitalResource>={status:"active",$and:[
      accessFilter,{$or:[{licenceExpiresAt:null},{licenceExpiresAt:{$gt:now}}]}
    ]};
    const rows=await this.resources.find(filter).sort({title:1,_id:1}).limit(limit).toArray();
    const catalogIds=[...new Set(rows.map(row=>row.catalogRecordId))];
    const activeCatalog=catalogIds.length
      ? await this.catalog.find({_id:{$in:catalogIds},status:"active",materialType:"digital"}).toArray()
      : [];
    const activeCatalogIds=new Set(activeCatalog.map(record=>record._id));
    const items=rows.filter(row=>activeCatalogIds.has(row.catalogRecordId)).map(row=>({
      _id:row._id,catalogRecordId:row.catalogRecordId,title:row.title,
      description:row.description,resourceUrl:row.resourceUrl,licenceName:row.licenceName,
      licenceExpiresAt:row.licenceExpiresAt,status:row.status
    }));
    return {items,limit};
  }
}
