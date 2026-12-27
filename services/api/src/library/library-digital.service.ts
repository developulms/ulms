import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { types as utilTypes } from "node:util";
import type { Filter } from "mongodb";
import { MongoService } from "../database/mongo.service";
import { AuthorizationService } from "../authorization/authorization.service";
import { OutboxWriter } from "../events/outbox-writer";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollection } from "../tenancy/tenant-mongo-collection";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import { LibraryCatalogRecord } from "./library.types";
import { CreateLibraryDigitalResourceInput, LibraryDigitalResource, UpdateLibraryDigitalResourceStatusInput } from "./library-digital.types";

const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const ROLE = /^[a-z][a-z0-9._:-]{1,63}$/;
function snapshotRecord(input: unknown, label: string, allowed: readonly string[]): Record<string, unknown> {
  if (typeof input !== "object" || input === null || utilTypes.isProxy(input) || Array.isArray(input)) {
    throw new BadRequestException(label + " must be an ordinary data object.");
  }
  try {
    const prototype = Object.getPrototypeOf(input);
    if (prototype !== Object.prototype && prototype !== null) throw new BadRequestException(label + " must be a plain data object.");
    const keys = Reflect.ownKeys(input);
    const descriptors = Object.getOwnPropertyDescriptors(input);
    const snapshot: Record<string, unknown> = Object.create(null);
    if (keys.length > allowed.length) throw new BadRequestException(label + " contains unsupported fields.");
    for (const key of keys) {
      if (typeof key !== "string" || !allowed.includes(key)) throw new BadRequestException(label + " contains unsupported fields.");
      const descriptor = descriptors[key];
      if (!descriptor || descriptor.enumerable !== true || !("value" in descriptor)) {
        throw new BadRequestException(label + " must contain only enumerable own data fields.");
      }
      snapshot[key] = descriptor.value;
    }
    return snapshot;
  } catch (error) {
    if (error instanceof BadRequestException) throw error;
    throw new BadRequestException(label + " could not be safely inspected.");
  }
}

function snapshotRoles(value: unknown): string[] {
  if (value === undefined) return [];
  if (typeof value !== "object" || value === null || utilTypes.isProxy(value) || !Array.isArray(value)) {
    throw new BadRequestException("Allowed roles must be an ordinary array.");
  }
  try {
    if (Object.getPrototypeOf(value) !== Array.prototype || value.length > 30) {
      throw new BadRequestException("Allowed roles must be a unique list of up to 30 valid role codes.");
    }
    const keys = Reflect.ownKeys(value);
    if (keys.length !== value.length + 1 || keys.some(key => key !== "length" &&
      (typeof key !== "string" || !/^(0|[1-9][0-9]*)$/.test(key) || Number(key) >= value.length))) {
      throw new BadRequestException("Allowed roles must be dense and contain no extra properties.");
    }
    const descriptors = Object.getOwnPropertyDescriptors(value);
    const roles: string[] = [];
    for (let index = 0; index < value.length; index += 1) {
      const descriptor = descriptors[String(index)];
      if (!descriptor || descriptor.enumerable !== true || !("value" in descriptor) ||
          typeof descriptor.value !== "string" || !ROLE.test(descriptor.value)) {
        throw new BadRequestException("Allowed roles must contain valid role codes.");
      }
      roles.push(descriptor.value);
    }
    if (new Set(roles).size !== roles.length) throw new BadRequestException("Allowed roles must be unique.");
    return roles;
  } catch (error) {
    if (error instanceof BadRequestException) throw error;
    throw new BadRequestException("Allowed roles could not be safely inspected.");
  }
}

function exactInput(input: unknown): CreateLibraryDigitalResourceInput {
  const value = snapshotRecord(input, "Digital resource", [
    "catalogRecordId", "title", "description", "resourceUrl", "accessLevel",
    "allowedRoles", "licenceName", "licenceExpiresAt"
  ]);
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
  if (value.accessLevel !== "open" && value.accessLevel !== "institutional" && value.accessLevel !== "roles") {
    throw new BadRequestException("Unsupported digital resource access level.");
  }
  const allowedRoles = snapshotRoles(value.allowedRoles);
  if (value.accessLevel === "roles" && allowedRoles.length === 0) {
    throw new BadRequestException("Role-restricted resources require at least one allowed role.");
  }
  if (value.accessLevel !== "roles" && allowedRoles.length > 0) {
    throw new BadRequestException("Allowed roles are valid only for role-restricted resources.");
  }
  if (typeof value.licenceName !== "string" || value.licenceName.trim().length < 2 ||
      value.licenceName !== value.licenceName.trim() || value.licenceName.length > 160) {
    throw new BadRequestException("A valid licence name is required.");
  }
  if (value.licenceExpiresAt !== undefined) {
    if (typeof value.licenceExpiresAt !== "string" ||
        !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value.licenceExpiresAt) ||
        !Number.isFinite(Date.parse(value.licenceExpiresAt)) ||
        new Date(value.licenceExpiresAt).toISOString() !== value.licenceExpiresAt ||
        Date.parse(value.licenceExpiresAt) <= Date.now()) {
      throw new BadRequestException("Licence expiry must be a future canonical UTC timestamp.");
    }
  }
  return Object.freeze({
    catalogRecordId: value.catalogRecordId,
    title: value.title,
    description: value.description,
    resourceUrl: value.resourceUrl,
    accessLevel: value.accessLevel,
    allowedRoles: Object.freeze(allowedRoles) as unknown as string[],
    licenceName: value.licenceName,
    ...(value.licenceExpiresAt === undefined ? {} : { licenceExpiresAt: value.licenceExpiresAt as string })
  });
}

function exactStatusInput(input: unknown): UpdateLibraryDigitalResourceStatusInput {
  const value = snapshotRecord(input, "Digital resource status", ["status", "expectedUpdatedAt"]);
  if (value.status !== "active" && value.status !== "suspended" && value.status !== "archived") {
    throw new BadRequestException("Digital resource status must be active, suspended or archived.");
  }
  if (typeof value.expectedUpdatedAt !== "string" ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value.expectedUpdatedAt) ||
      !Number.isFinite(Date.parse(value.expectedUpdatedAt)) ||
      new Date(value.expectedUpdatedAt).toISOString() !== value.expectedUpdatedAt) {
    throw new BadRequestException("A canonical expected update timestamp is required.");
  }
  return Object.freeze({ status: value.status, expectedUpdatedAt: value.expectedUpdatedAt });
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
    const safeInput = exactInput(input);
    const context = this.tenant.require();
    this.auth.assertCurrentAllowed({type:"library-digital-resource",tenantId:context.tenantId},
      "library.digital-resource.manage",{requiredPermissions:["library.digital-resource.manage"]});
    return this.mongo.withTransaction(async session => {
      const record = await this.catalog.findOne({_id:safeInput.catalogRecordId,status:"active"},session);
      if (!record || record.materialType !== "digital") throw new NotFoundException("An active digital catalog record in this tenant is required.");
      const now = new Date();
      const resource: LibraryDigitalResource = {
        _id: randomUUID(), tenantId: context.tenantId, catalogRecordId: record._id,
        title: safeInput.title, description: safeInput.description, resourceUrl: safeInput.resourceUrl,
        accessLevel: safeInput.accessLevel, allowedRoles: [...(safeInput.allowedRoles ?? [])],
        licenceName: safeInput.licenceName, licenceExpiresAt: safeInput.licenceExpiresAt ? new Date(safeInput.licenceExpiresAt) : null,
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
  async list(input:{catalogRecordId?:string;query?:string;limit?:string;status?:string}={}) {
    const context=this.tenant.require();
    const limit=input.limit===undefined?50:Number(input.limit);
    if(!Number.isInteger(limit)||limit<1||limit>100)throw new BadRequestException("Limit must be from 1 to 100.");
    const status=input.status ?? "active";
    if(status!=="active"&&status!=="suspended"&&status!=="archived")throw new BadRequestException("Digital resource status filter is invalid.");
    const permission=status==="active"?"library.digital-resource.read":"library.digital-resource.manage";
    this.auth.assertCurrentAllowed({type:"library-digital-resource-list",tenantId:context.tenantId},
      permission,{requiredPermissions:[permission]});
    const filter:Filter<LibraryDigitalResource>={status};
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
  async updateStatus(resourceId: string, input: UpdateLibraryDigitalResourceStatusInput) {
    if (typeof resourceId !== "string" || !ID.test(resourceId)) {
      throw new BadRequestException("A valid digital resource identifier is required.");
    }
    const safeInput = exactStatusInput(input);
    const context = this.tenant.require();
    this.auth.assertCurrentAllowed({type:"library-digital-resource",id:resourceId,tenantId:context.tenantId},
      "library.digital-resource.manage",{requiredPermissions:["library.digital-resource.manage"]});
    return this.mongo.withTransaction(async session => {
      const current = await this.resources.findOne({_id:resourceId},session);
      if (!current) throw new NotFoundException("Digital resource was not found in this tenant.");
      if (current.updatedAt.toISOString() !== safeInput.expectedUpdatedAt) {
        throw new ConflictException("Digital resource changed before its status update; reload and retry.");
      }
      if (current.status === safeInput.status) {
        throw new ConflictException("Digital resource already has the requested status.");
      }
      if (current.status === "archived") {
        throw new ConflictException("Archived digital resources cannot be reactivated or changed.");
      }
      const allowed = current.status === "active"
        ? safeInput.status === "suspended" || safeInput.status === "archived"
        : safeInput.status === "active" || safeInput.status === "archived";
      if (!allowed) throw new ConflictException("The requested digital resource status transition is not permitted.");
      const now = new Date(Math.max(Date.now(), current.updatedAt.getTime() + 1));
      if (safeInput.status === "active") {
        const catalogRecord = await this.catalog.findOne({_id:current.catalogRecordId,status:"active"},session);
        if (!catalogRecord || catalogRecord.materialType !== "digital") {
          throw new ConflictException("A suspended resource cannot be reactivated without an active digital catalog record.");
        }
        if (current.licenceExpiresAt && current.licenceExpiresAt.getTime() <= now.getTime()) {
          throw new ConflictException("An expired digital resource licence cannot be reactivated.");
        }
      }
      const result = await this.resources.updateOne(
        {_id:resourceId,status:current.status,updatedAt:current.updatedAt},
        {$set:{status:safeInput.status,updatedAt:now,updatedBy:context.subjectId}},session
      );
      if (result.modifiedCount !== 1) {
        throw new ConflictException("Digital resource changed before its status update; reload and retry.");
      }
      const eventType = safeInput.status === "archived" ? "library.digital-resource.archived"
        : safeInput.status === "suspended" ? "library.digital-resource.suspended"
        : "library.digital-resource.reactivated";
      await this.outbox.append({eventType,schemaVersion:1,aggregateType:"library-digital-resource",aggregateId:resourceId,
        payload:{previousStatus:current.status,status:safeInput.status,catalogRecordId:current.catalogRecordId}},session);
      return {...current,status:safeInput.status,updatedAt:now,updatedBy:context.subjectId};
    });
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
