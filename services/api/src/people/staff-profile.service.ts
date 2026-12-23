import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { createHash, randomUUID } from "node:crypto";
import { MongoService } from "../database/mongo.service";
import { OutboxWriter } from "../events/outbox-writer";
import { AuthorizationService } from "../authorization/authorization.service";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollection, TenantOwnedDocument } from "../tenancy/tenant-mongo-collection";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import { normalizeStaffProfileProposal, validateStaffProfileApproval } from "./staff-profile-policy";

interface StaffProfileDocument extends TenantOwnedDocument {
  _id: string; profileReference: string; personReference: string; staffNumber: string;
  givenName: string; familyName: string; displayName?: string;
  affiliations: readonly { organizationReference: string; type: string; effectiveFrom: string; effectiveTo?: string }[];
  effectiveFrom: string; effectiveTo?: string; status: "draft"|"active"|"suspended"|"ended"; version: number;
  createdBy: string; updatedBy: string; createdAt: Date; updatedAt: Date; proposalHash: string;
  approval?: { requesterReference: string; approverReference: string; approvedAt: string; authorizationReference: string; auditReference: string };
}
@Injectable()
export class StaffProfileService {
  constructor(
    private readonly mongo: MongoService,
    private readonly tenantContext: TenantContextService,
    private readonly authorization: AuthorizationService,
    private readonly outbox: OutboxWriter,
    private readonly collections: TenantMongoCollectionFactory
  ) {}
  private get profiles(): TenantMongoCollection<StaffProfileDocument> {
    return this.collections.forCollection<StaffProfileDocument>("tenant_staff_profiles");
  }
  private authorize(profileReference: string, permission: string): void {
    const { tenantId } = this.tenantContext.require();
    this.authorization.assertCurrentAllowed(
      { type: "staff-profile", id: profileReference, tenantId },
      permission,
      { requiredPermissions: [permission] }
    );
  }
  async createProposal(input: unknown) {
    let proposal: ReturnType<typeof normalizeStaffProfileProposal>;
    try { proposal = normalizeStaffProfileProposal(input); }
    catch (error) { throw new BadRequestException(error instanceof Error ? error.message : "Staff profile proposal is invalid."); }
    const context = this.tenantContext.require();
    this.authorize(proposal.profileReference, "people.staff.profile.manage");
    const hash = createHash("sha256").update(JSON.stringify(proposal)).digest("hex");
    return this.mongo.withTransaction(async session => {
      const existing = await this.profiles.findOne({ profileReference: proposal.profileReference }, session);
      if (existing) {
        if (existing.createdBy === context.subjectId && existing.proposalHash === hash) return this.project(existing);
        throw new ConflictException("A staff profile already exists for this profile reference.");
      }
      const now = new Date();
      const document: StaffProfileDocument = {
        _id: randomUUID(), tenantId: context.tenantId,
        profileReference: proposal.profileReference, personReference: proposal.personReference,
        staffNumber: proposal.staffNumber, givenName: proposal.givenName, familyName: proposal.familyName,
        ...(proposal.displayName === undefined ? {} : { displayName: proposal.displayName }),
        affiliations: proposal.affiliations, effectiveFrom: proposal.effectiveFrom,
        ...(proposal.effectiveTo === undefined ? {} : { effectiveTo: proposal.effectiveTo }),
        status: "draft", version: 1, proposalHash: hash,
        createdBy: context.subjectId, updatedBy: context.subjectId, createdAt: now, updatedAt: now
      };
      await this.profiles.insertOne(document, session);
      await this.outbox.append({
        eventType: "people.staff.profile.proposed", schemaVersion: 1,
        aggregateType: "staff-profile", aggregateId: document._id,
        payload: { profileReference: document.profileReference, version: 1, actorSubjectId: context.subjectId }
      }, session);
      return this.project(document);
    }).catch(error => {
      const code = error && typeof error === "object" && "code" in error ? (error as { code?: unknown }).code : undefined;
      if (code === 11000) throw new ConflictException("The staff profile reference or staff number already exists in this institution.");
      throw error;
    });
  }
  async get(profileReference: string) {
    if (typeof profileReference !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,119}$/.test(profileReference)) throw new BadRequestException("A valid profile reference is required.");
    this.authorize(profileReference, "people.staff.profile.read");
    const profile = await this.profiles.findOne({ profileReference });
    if (!profile) throw new NotFoundException("Staff profile was not found in the active institution.");
    return this.project(profile);
  }
  async approve(profileReference: string, input: unknown) {
    const context = this.tenantContext.require();
    this.authorize(profileReference, "people.staff.profile.approve");
    let evidence: ReturnType<typeof validateStaffProfileApproval>;
    try { evidence = validateStaffProfileApproval(input); }
    catch (error) { throw new BadRequestException(error instanceof Error ? error.message : "Staff profile approval evidence is invalid."); }
    if (evidence.profileReference !== profileReference || evidence.approverReference !== context.subjectId) {
      throw new BadRequestException("Approval evidence must identify the target profile and authenticated approver.");
    }
    return this.mongo.withTransaction(async session => {
      const current = await this.profiles.findOne({ profileReference }, session);
      if (!current) throw new NotFoundException("Staff profile was not found in the active institution.");
      if (current.status !== "draft" || current.createdBy !== evidence.requesterReference) throw new ConflictException("Only the original requester's draft may be independently approved.");
      if (current.createdBy === context.subjectId) throw new BadRequestException("A staff profile requester cannot approve their own proposal.");
      const now = new Date();
      const result = await this.profiles.updateOne(
        { profileReference, status: "draft", version: current.version },
        { $set: { status: "active", approval: evidence, updatedBy: context.subjectId, updatedAt: now }, $inc: { version: 1 } },
        session
      );
      if (result.modifiedCount !== 1) throw new ConflictException("Staff profile changed concurrently; reload before approving.");
      const updated = await this.profiles.findOne({ profileReference }, session);
      if (!updated) throw new NotFoundException("Staff profile disappeared during approval.");
      await this.outbox.append({
        eventType: "people.staff.profile.approved", schemaVersion: 1,
        aggregateType: "staff-profile", aggregateId: updated._id,
        payload: { profileReference, version: updated.version, requesterReference: evidence.requesterReference, approverReference: context.subjectId }
      }, session);
      return this.project(updated);
    });
  }
  private project(profile: StaffProfileDocument) {
    return {
      id: profile._id, tenantId: profile.tenantId, profileReference: profile.profileReference,
      personReference: profile.personReference, staffNumber: profile.staffNumber,
      givenName: profile.givenName, familyName: profile.familyName, displayName: profile.displayName ?? null,
      affiliations: profile.affiliations, effectiveFrom: profile.effectiveFrom, effectiveTo: profile.effectiveTo ?? null,
      status: profile.status, version: profile.version, approval: profile.approval ?? null,
      updatedAt: profile.updatedAt.toISOString()
    };
  }
}
