import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { createHash, randomUUID } from "node:crypto";
import { MongoService } from "../database/mongo.service";
import { OutboxWriter } from "../events/outbox-writer";
import { AuthorizationService } from "../authorization/authorization.service";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollection } from "../tenancy/tenant-mongo-collection";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import { normalizeStaffProfileCommand } from "./staff-profile-record-policy.js";
import { TenantStaffProfile } from "./staff-profile-record.types";
interface StaffResource { tenantId: string; resourceType: string; resourceId: string; displayName: string; status: string; }
@Injectable()
export class StaffProfileRecordService {
  constructor(private readonly mongo: MongoService, private readonly tenantContext: TenantContextService,
    private readonly authorization: AuthorizationService, private readonly outbox: OutboxWriter,
    private readonly collections: TenantMongoCollectionFactory) {}
  private get profiles(): TenantMongoCollection<TenantStaffProfile> { return this.collections.forCollection<TenantStaffProfile>("tenant_staff_profiles"); }
  private get resources(): TenantMongoCollection<StaffResource> { return this.collections.forCollection<StaffResource>("tenant_resource_registry"); }
  private authorize(staffId: string, permission: string): void {
    const { tenantId } = this.tenantContext.require();
    this.authorization.assertCurrentAllowed({ type: "staff-profile", id: staffId, tenantId }, permission, { requiredPermissions: [permission] });
  }
  async get(staffId: string) {
    if (typeof staffId !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(staffId)) throw new BadRequestException("A valid staff identifier is required.");
    this.authorize(staffId, "people.staff.profile.read");
    const profile = await this.profiles.findOne({ staffId });
    if (!profile) throw new NotFoundException("Staff profile was not found in the active institution.");
    return this.project(profile);
  }
  async update(staffId: string, input: unknown) {
    const context = this.tenantContext.require();
    let command: ReturnType<typeof normalizeStaffProfileCommand>;
    try { command = normalizeStaffProfileCommand(input, staffId); }
    catch (error) { throw new BadRequestException(error instanceof Error ? error.message : "Invalid staff profile command."); }
    this.authorize(staffId, "people.staff.profile.manage");
    const values = { staffId, displayName: command.displayName, preferredName: command.preferredName,
      workEmail: command.workEmail, workPhone: command.workPhone, jobTitle: command.jobTitle };
    const hash = createHash("sha256").update(JSON.stringify({ ...values, expectedVersion: command.expectedVersion ?? null })).digest("hex");
    return this.mongo.withTransaction(async session => {
      const resource = await this.resources.findOne({ resourceType: "staff", resourceId: staffId, status: "active" }, session);
      if (!resource) throw new NotFoundException("An active staff resource was not found in the active institution.");
      const current = await this.profiles.findOne({ staffId }, session);
      if (current?.lastRequestId === command.requestId) {
        if (current.lastCommandHash !== hash) throw new ConflictException("The requestId was already used for a different staff profile command.");
        return this.project(current);
      }
      const now = new Date();
      if (!current) {
        if (command.expectedVersion !== undefined && command.expectedVersion !== 0) throw new ConflictException("Staff profile does not exist at the expected version.");
        const profile: TenantStaffProfile = { _id: randomUUID(), tenantId: context.tenantId, ...values, version: 1,
          lastRequestId: command.requestId, lastCommandHash: hash, createdBy: context.subjectId, updatedBy: context.subjectId, createdAt: now, updatedAt: now };
        await this.profiles.insertOne(profile, session);
        await this.outbox.append({ eventType: "people.staff.profile.created", schemaVersion: 1, aggregateType: "staff-profile", aggregateId: profile._id, payload: { staffId, version: 1, actorSubjectId: context.subjectId } }, session);
        return this.project(profile);
      }
      if (command.expectedVersion === undefined || command.expectedVersion !== current.version) throw new ConflictException("Staff profile version is stale or missing; reload before retrying.");
      const result = await this.profiles.updateOne({ staffId, version: command.expectedVersion }, { $set: { ...values, lastRequestId: command.requestId, lastCommandHash: hash, updatedBy: context.subjectId, updatedAt: now }, $inc: { version: 1 } }, session);
      if (result.modifiedCount !== 1) throw new ConflictException("Staff profile changed concurrently; reload before retrying.");
      const updated = await this.profiles.findOne({ staffId }, session);
      if (!updated) throw new NotFoundException("Staff profile disappeared during update.");
      await this.outbox.append({ eventType: "people.staff.profile.updated", schemaVersion: 1, aggregateType: "staff-profile", aggregateId: updated._id, payload: { staffId, version: updated.version, actorSubjectId: context.subjectId } }, session);
      return this.project(updated);
    }).catch(error => {
      const code = error && typeof error === "object" && "code" in error ? (error as { code?: unknown }).code : undefined;
      if (code === 11000) throw new ConflictException("The staff profile requestId or staff profile already exists; reload before retrying.");
      throw error;
    });
  }
  private project(profile: TenantStaffProfile) {
    return { id: profile._id, tenantId: profile.tenantId, staffId: profile.staffId, version: profile.version,
      displayName: profile.displayName, preferredName: profile.preferredName, workEmail: profile.workEmail,
      workPhone: profile.workPhone, jobTitle: profile.jobTitle, updatedAt: profile.updatedAt.toISOString() };
  }
}
