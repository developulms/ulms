import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { createHash, randomUUID } from "node:crypto";
import { MongoService } from "../database/mongo.service";
import { OutboxWriter } from "../events/outbox-writer";
import { AuthorizationService } from "../authorization/authorization.service";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollection, TenantOwnedDocument } from "../tenancy/tenant-mongo-collection";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import { StudentProfileCommand, StudentProfileStatus, TenantStudentProfile } from "./student-profile.types";

interface StudentIdentityLink extends TenantOwnedDocument { subjectId: string; studentResourceId: string; status: "ACTIVE" | "REVOKED"; }
interface StudentResource extends TenantOwnedDocument { _id: string; resourceType: string; resourceId: string; displayName: string; status: string; }
interface StudentMembership extends TenantOwnedDocument { subjectId: string; status: "active" | "suspended" | "revoked"; }
const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const STATUSES = new Set<StudentProfileStatus>(["PENDING", "ACTIVE", "SUSPENDED", "WITHDRAWN"]);

function isValidEmail(value: string): boolean {
  if (value.length > 254) return false;
  const at = value.indexOf("@");
  if (at < 1 || at !== value.lastIndexOf("@") || at > 64 || at === value.length - 1) return false;
  const local = value.slice(0, at);
  if (local.startsWith(".") || local.endsWith(".") || local.includes("..")) return false;
  for (let index = 0; index < local.length; index += 1) {
    const code = local.charCodeAt(index);
    const isLetter = (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
    const isDigit = code >= 48 && code <= 57;
    const isAtomSpecial = "!#$%&'*+-/=?^_`{|}~".includes(local[index]);
    if (!isLetter && !isDigit && code !== 46 && !isAtomSpecial) return false;
  }
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code <= 32 || code === 127) return false;
  }
  const domain = value.slice(at + 1);
  if (domain.length > 253 || domain.indexOf(".") < 1 || domain.endsWith(".")) return false;
  const labels = domain.split(".");
  if (labels.length < 2) return false;
  for (const label of labels) {
    if (label.length < 1 || label.length > 63 || label.startsWith("-") || label.endsWith("-")) return false;
    for (let index = 0; index < label.length; index += 1) {
      const code = label.charCodeAt(index);
      const isLetter = (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
      const isDigit = code >= 48 && code <= 57;
      if (!isLetter && !isDigit && code !== 45) return false;
    }
  }
  return true;
}

function requiredText(value: unknown, field: string, max = 120): string {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max) throw new BadRequestException(field + " must be a non-empty string of at most " + max + " characters.");
  return value.trim();
}
function optionalText(value: unknown, field: string, max = 160): string | null {
  if (value === undefined || value === null || value === "") return null;
  return requiredText(value, field, max);
}
function dateOnly(value: unknown): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new BadRequestException("dateOfBirth must use YYYY-MM-DD.");
  const parsed = new Date(value + "T00:00:00.000Z");
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) throw new BadRequestException("dateOfBirth is not a valid calendar date.");
  return value;
}


function strictRecord(value: unknown, allowed: readonly string[], field: string): Record<string, unknown> {
  if (!value || typeof value !== "object") throw new BadRequestException(field + " must be a plain object.");
  try {
    if (Array.isArray(value)) throw new BadRequestException(field + " must be a plain object.");
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) throw new BadRequestException(field + " must be a plain object.");
    const keys = Reflect.ownKeys(value);
    const snapshot: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    for (const key of keys) {
      if (typeof key !== "string" || !allowed.includes(key)) throw new BadRequestException(field + " contains unsupported fields.");
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !("value" in descriptor) || descriptor.enumerable !== true) {
        throw new BadRequestException(field + " cannot contain accessor or non-enumerable properties.");
      }
      snapshot[key] = descriptor.value;
    }
    return snapshot;
  } catch (error) {
    if (error instanceof BadRequestException) throw error;
    throw new BadRequestException(field + " must be a safely readable plain object.");
  }
}

function normalizeStudentProfileCommand(input: unknown, trustedStudentId?: string): StudentProfileCommand {
  const fields = ["legalGivenName", "legalFamilyName", "preferredName", "email", "phone", "dateOfBirth", "requestId", "expectedVersion"];
  const source = strictRecord(input, trustedStudentId === undefined ? ["studentId", ...fields] : fields, "Student profile command");
  const studentId = requiredText(trustedStudentId === undefined ? source.studentId : trustedStudentId, "studentId");
  if (!IDENTIFIER.test(studentId)) throw new BadRequestException("A valid student identifier is required.");
  const legalGivenName = requiredText(source.legalGivenName, "legalGivenName");
  const legalFamilyName = requiredText(source.legalFamilyName, "legalFamilyName");
  const preferredName = optionalText(source.preferredName, "preferredName");
  const emailValue = optionalText(source.email, "email", 254);
  if (emailValue && !isValidEmail(emailValue)) throw new BadRequestException("email must be a valid email address.");
  const phone = optionalText(source.phone, "phone", 40);
  if (phone && !/^[+0-9().\s-]{6,40}$/.test(phone)) throw new BadRequestException("phone contains unsupported characters or length.");
  const dateOfBirth = dateOnly(source.dateOfBirth);
  const requestId = requiredText(source.requestId, "requestId", 128);
  if (!IDENTIFIER.test(requestId)) throw new BadRequestException("requestId contains unsupported characters.");
  const expectedVersion = source.expectedVersion;
  if (expectedVersion !== undefined && (typeof expectedVersion !== "number" || !Number.isSafeInteger(expectedVersion) || expectedVersion < 0)) {
    throw new BadRequestException("expectedVersion must be a nonnegative safe integer.");
  }
  return Object.freeze({ studentId, legalGivenName, legalFamilyName, preferredName,
    email: emailValue?.toLowerCase() ?? null, phone, dateOfBirth, requestId,
    expectedVersion: expectedVersion as number | undefined });
}

@Injectable()
export class StudentProfileService {
  constructor(
    private readonly mongo: MongoService, private readonly tenantContext: TenantContextService,
    private readonly authorization: AuthorizationService, private readonly outbox: OutboxWriter,
    private readonly collections: TenantMongoCollectionFactory
  ) {}
  private get profiles(): TenantMongoCollection<TenantStudentProfile> { return this.collections.forCollection<TenantStudentProfile>("tenant_student_profiles"); }
  private get identityLinks(): TenantMongoCollection<StudentIdentityLink> { return this.collections.forCollection<StudentIdentityLink>("tenant_student_identity_links"); }
  private get students(): TenantMongoCollection<StudentResource> { return this.collections.forCollection<StudentResource>("tenant_resource_registry"); }
  private get memberships(): TenantMongoCollection<StudentMembership> { return this.collections.forCollection<StudentMembership>("tenant_memberships"); }

  private authorize(studentId: string, permission: string): void {
    const { tenantId } = this.tenantContext.require();
    this.authorization.assertCurrentAllowed({ type: "student-profile", id: studentId, tenantId }, permission, { requiredPermissions: [permission] });
  }
  async getMine() {
    const context = this.tenantContext.require();
    this.authorize("self", "people.student.profile.self.read");
    const membership = await this.memberships.findOne({ subjectId: context.subjectId, status: "active" });
    if (!membership) throw new NotFoundException("The authenticated student has no active membership in the active institution.");
    const link = await this.identityLinks.findOne({ subjectId: context.subjectId, status: "ACTIVE" });
    if (!link) throw new NotFoundException("No active student identity is linked to this account in the active institution.");
    const student = await this.students.findOne({ resourceType: "student", resourceId: link.studentResourceId, status: "active" });
    if (!student) throw new NotFoundException("The linked student record is not active in the active institution.");
    return this.getForStudent(link.studentResourceId, "people.student.profile.self.read");
  }
  async getForStudent(studentId: string, permission = "people.student.profile.read") {
    this.assertStudentId(studentId); this.authorize(studentId, permission);
    const profile = await this.profiles.findOne({ studentId });
    if (!profile) throw new NotFoundException("Student profile was not found in the active institution.");
    return this.project(profile);
  }
  async updateMine(command: Omit<StudentProfileCommand, "studentId">) {
    const context = this.tenantContext.require();
    const membership = await this.memberships.findOne({ subjectId: context.subjectId, status: "active" });
    if (!membership) throw new NotFoundException("The authenticated student has no active membership in the active institution.");
    const link = await this.identityLinks.findOne({ subjectId: context.subjectId, status: "ACTIVE" });
    if (!link) throw new NotFoundException("No active student identity is linked to this account in the active institution.");
    const student = await this.students.findOne({ resourceType: "student", resourceId: link.studentResourceId, status: "active" });
    if (!student) throw new NotFoundException("The linked student record is not active in the active institution.");
    return this.updateForStudent(link.studentResourceId, command, "people.student.profile.self.manage");
  }

  async update(command: unknown, permission = "people.student.profile.manage") {
    return this.updateNormalized(normalizeStudentProfileCommand(command), permission);
  }

  async updateForStudent(studentId: string, command: unknown, permission = "people.student.profile.manage") {
    return this.updateNormalized(normalizeStudentProfileCommand(command, studentId), permission);
  }

  private async updateNormalized(command: StudentProfileCommand, permission: string) {
    const context = this.tenantContext.require();
    const studentId = command.studentId;
    this.assertStudentId(studentId);
    this.authorize(studentId, permission);
    const legalGivenName = command.legalGivenName;
    const legalFamilyName = command.legalFamilyName;
    const preferredName = command.preferredName ?? null;
    const emailValue = command.email ?? null;
    const phone = command.phone ?? null;
    const dateOfBirth = command.dateOfBirth ?? null;
    const requestId = command.requestId;
    const expectedVersion = command.expectedVersion;
    const values = { studentId, legalGivenName, legalFamilyName, preferredName, email: emailValue, phone, dateOfBirth };
    const commandHash = createHash("sha256").update(JSON.stringify(values)).digest("hex");

    return this.mongo.withTransaction(async session => {
      const student = await this.students.findOne({ resourceType: "student", resourceId: studentId, status: "active" }, session);
      if (!student) throw new NotFoundException("An active student record was not found in the active institution.");
      const current = await this.profiles.findOne({ studentId }, session);
      if (current?.lastRequestId === requestId) {
        if (current.lastCommandHash !== commandHash) throw new ConflictException("The requestId was already used for a different student profile command.");
        return this.project(current);
      }
      const now = new Date();
      if (!current) {
        if (expectedVersion !== undefined && expectedVersion !== 0) throw new ConflictException("The student profile does not yet exist at the expected version.");
        const profile: TenantStudentProfile = {
          _id: randomUUID(), tenantId: context.tenantId, ...values, status: "ACTIVE", version: 1,
          lastRequestId: requestId, lastCommandHash: commandHash, createdBy: context.subjectId,
          updatedBy: context.subjectId, createdAt: now, updatedAt: now
        };
        await this.profiles.insertOne(profile, session);
        await this.outbox.append({ eventType: "people.student.profile.created", schemaVersion: 1, aggregateType: "student-profile", aggregateId: profile._id, payload: { studentId, version: 1, actorSubjectId: context.subjectId } }, session);
        return this.project(profile);
      }
      if (expectedVersion === undefined || expectedVersion !== current.version) throw new ConflictException("Student profile version is stale or missing; reload before retrying.");
      const result = await this.profiles.updateOne({ studentId, version: expectedVersion }, { $set: { ...values, lastRequestId: requestId, lastCommandHash: commandHash, updatedBy: context.subjectId, updatedAt: now }, $inc: { version: 1 } }, session);
      if (result.modifiedCount !== 1) throw new ConflictException("Student profile changed concurrently; reload before retrying.");
      const updated = await this.profiles.findOne({ studentId }, session);
      if (!updated) throw new NotFoundException("Student profile disappeared during update.");
      await this.outbox.append({ eventType: "people.student.profile.updated", schemaVersion: 1, aggregateType: "student-profile", aggregateId: updated._id, payload: { studentId, version: updated.version, actorSubjectId: context.subjectId } }, session);
      return this.project(updated);
    }).catch(error => {
      const code = error && typeof error === "object" && "code" in error ? (error as { code?: unknown }).code : undefined;
      if (code === 11000) throw new ConflictException("The profile requestId or student profile already exists; reload before retrying.");
      throw error;
    });
  }
  private assertStudentId(value: string): void { if (!IDENTIFIER.test(value)) throw new BadRequestException("A valid student identifier is required."); }
  private project(profile: TenantStudentProfile) {
    if (!STATUSES.has(profile.status)) throw new ConflictException("Stored student profile lifecycle state is invalid.");
    return { id: profile._id, tenantId: profile.tenantId, studentId: profile.studentId, version: profile.version,
      status: profile.status, legalGivenName: profile.legalGivenName, legalFamilyName: profile.legalFamilyName,
      preferredName: profile.preferredName, email: profile.email, phone: profile.phone, dateOfBirth: profile.dateOfBirth,
      updatedAt: profile.updatedAt.toISOString() };
  }
}
