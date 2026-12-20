import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { createHash, randomUUID } from "node:crypto";
import { MongoService } from "../database/mongo.service";
import { AuthorizationService } from "../authorization/authorization.service";
import { OutboxWriter } from "../events/outbox-writer";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import { SaveStudentProfileInput, StudentIdentityLink, StudentMembership, StudentProfileDocument } from "./student-profile.types";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
function requiredText(value: unknown, field: string, max = 120): string {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max) {
    throw new BadRequestException(field + " must be a non-empty string within its length limit.");
  }
  return value.trim();
}
function optionalText(value: unknown, field: string, max: number): string | null {
  if (value === undefined || value === null || value === "") return null;
  return requiredText(value, field, max);
}
function dateOnly(value: unknown): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new BadRequestException("dateOfBirth must use YYYY-MM-DD.");
  }
  const date = new Date(value + "T00:00:00.000Z");
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new BadRequestException("dateOfBirth is not a valid calendar date.");
  }
  return value;
}
function validateInput(input: SaveStudentProfileInput) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new BadRequestException("Student profile input must be an object.");
  }
  const allowed = new Set(["legalGivenName", "legalFamilyName", "preferredName", "email", "phone", "dateOfBirth", "expectedVersion", "requestId"]);
  if (Object.keys(input).some(key => !allowed.has(key))) {
    throw new BadRequestException("Student profile input contains unsupported fields.");
  }
  const legalGivenName = requiredText(input.legalGivenName, "legalGivenName");
  const legalFamilyName = requiredText(input.legalFamilyName, "legalFamilyName");
  const preferredName = optionalText(input.preferredName, "preferredName", 160);
  const email = optionalText(input.email, "email", 254)?.toLowerCase() ?? null;
  if (email && !EMAIL.test(email)) throw new BadRequestException("email must be a valid email address.");
  const phone = optionalText(input.phone, "phone", 40);
  if (phone && !/^[+0-9().\-\s]{6,40}$/.test(phone)) throw new BadRequestException("phone contains unsupported characters or length.");
  const dob = dateOnly(input.dateOfBirth);
  const requestId = requiredText(input.requestId, "requestId", 128);
  if (!ID.test(requestId)) throw new BadRequestException("requestId format is invalid.");
  if (input.expectedVersion !== undefined && (!Number.isSafeInteger(input.expectedVersion) || input.expectedVersion < 0)) {
    throw new BadRequestException("expectedVersion must be a nonnegative safe integer.");
  }
  const value = { legalGivenName, legalFamilyName, preferredName, email, phone, dateOfBirth: dob };
  const fingerprint = createHash("sha256").update(JSON.stringify(value)).digest("hex");
  return { ...value, requestId, expectedVersion: input.expectedVersion, fingerprint };
}

@Injectable()
export class StudentProfileService {
  constructor(
    private readonly mongo: MongoService,
    private readonly context: TenantContextService,
    private readonly authorization: AuthorizationService,
    private readonly collections: TenantMongoCollectionFactory,
    private readonly outbox: OutboxWriter
  ) {}
  private get profiles() { return this.collections.forCollection<StudentProfileDocument>("tenant_student_profiles"); }
  private get identityLinks() { return this.collections.forCollection<StudentIdentityLink>("tenant_student_identity_links"); }
  private get memberships() { return this.collections.forCollection<StudentMembership>("tenant_memberships"); }

  async get(studentId: string) {
    const context = this.context.require();
    if (!ID.test(studentId)) throw new BadRequestException("Student identifier is invalid.");
    this.authorization.assertCurrentAllowed({ type: "student-profile", id: studentId, tenantId: context.tenantId }, "people.student-profile.read", { requiredPermissions: ["people.student-profile.read"] });
    const profile = await this.profiles.findOne({ studentId });
    if (!profile) throw new NotFoundException("Student profile was not found.");
    return this.toResponse(profile);
  }

  async save(studentId: string, input: SaveStudentProfileInput) {
    const context = this.context.require();
    if (!ID.test(studentId)) throw new BadRequestException("Student identifier is invalid.");
    const value = validateInput(input);
    this.authorization.assertCurrentAllowed({ type: "student-profile", id: studentId, tenantId: context.tenantId }, "people.student-profile.write", { requiredPermissions: ["people.student-profile.write"] });
    return this.mongo.withTransaction(async session => {
      const identityLink = await this.identityLinks.findOne({ studentResourceId: studentId, status: "ACTIVE" }, session);
      if (!identityLink) throw new NotFoundException("An active student identity link was not found in this institution.");
      const membership = await this.memberships.findOne({ subjectId: identityLink.subjectId, status: "active" }, session);
      if (!membership) throw new NotFoundException("The linked student does not have an active membership in this institution.");
      const current = await this.profiles.findOne({ studentId }, session);
      if (current && current.lastRequestId === value.requestId) {
        if (current.lastRequestFingerprint !== value.fingerprint) throw new ConflictException("This requestId was already used with different profile content.");
        return this.toResponse(current);
      }
      if (!current && value.expectedVersion !== undefined && value.expectedVersion !== 0) {
        throw new ConflictException("Student profile does not yet exist at the expected version.");
      }
      if (current && value.expectedVersion !== current.version) {
        throw new ConflictException("Student profile changed before this update; reload and retry with its current version.");
      }
      const now = new Date();
      const next: StudentProfileDocument = {
        _id: current?._id ?? randomUUID(),
        tenantId: context.tenantId,
        studentId,
        ...valueFields(value),
        status: current?.status ?? "PENDING",
        version: (current?.version ?? 0) + 1,
        createdBy: current?.createdBy ?? context.subjectId,
        updatedBy: context.subjectId,
        createdAt: current?.createdAt ?? now,
        updatedAt: now,
        lastRequestId: value.requestId,
        lastRequestFingerprint: value.fingerprint
      };
      if (current) {
        const updated = await this.profiles.updateOne(
          { _id: current._id, version: current.version },
          { $set: { ...valueFields(value), updatedBy: context.subjectId, updatedAt: now, version: next.version, lastRequestId: value.requestId, lastRequestFingerprint: value.fingerprint } },
          session
        );
        if (updated.modifiedCount !== 1) throw new ConflictException("Student profile changed concurrently; reload and retry.");
      } else {
        try { await this.profiles.insertOne(next, session); }
        catch (error) {
          if ((error as { code?: number }).code === 11000) throw new ConflictException("A student profile already exists; reload before retrying.");
          throw error;
        }
      }
      await this.outbox.append({
        eventType: current ? "people.student-profile.updated" : "people.student-profile.created",
        schemaVersion: 1, aggregateType: "student-profile", aggregateId: next._id,
        payload: { studentId, version: next.version, changedFields: Object.keys(valueFields(value)) }
      }, session);
      return this.toResponse(next);
    });
  }

  private toResponse(item: StudentProfileDocument) {
    return { id: item._id, tenantId: item.tenantId, studentId: item.studentId, legalGivenName: item.legalGivenName,
      legalFamilyName: item.legalFamilyName, preferredName: item.preferredName, email: item.email, phone: item.phone,
      dateOfBirth: item.dateOfBirth, status: item.status, version: item.version, updatedAt: item.updatedAt.toISOString() };
  }
}
function valueFields(value: ReturnType<typeof validateInput>) {
  return { legalGivenName: value.legalGivenName, legalFamilyName: value.legalFamilyName, preferredName: value.preferredName,
    email: value.email, phone: value.phone, dateOfBirth: value.dateOfBirth };
}
