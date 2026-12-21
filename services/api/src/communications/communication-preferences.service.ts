import { BadRequestException, ConflictException, Injectable } from "@nestjs/common";
import { AuthorizationService } from "../authorization/authorization.service";
import { MongoService } from "../database/mongo.service";
import { OutboxWriter } from "../events/outbox-writer";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollection, TenantOwnedDocument } from "../tenancy/tenant-mongo-collection";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import {
  COMMUNICATION_CATEGORIES,
  CommunicationPreferences,
  CommunicationPreferenceInput,
  normalizeCommunicationPreferences
} from "./communication-preference-policy";

interface CommunicationPreferenceDocument extends TenantOwnedDocument {
  _id: string;
  tenantId: string;
  subjectId: string;
  schemaVersion: 1;
  preferences: CommunicationPreferences;
  updatedAt: Date;
  updatedBy: string;
}
export interface UpdateCommunicationPreferencesInput {
  readonly preferences: CommunicationPreferenceInput;
  readonly expectedUpdatedAt?: string;
}
const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
function isRecord(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
function assertPlainDataRecord(value: unknown, message: string): asserts value is Record<string, unknown> {
  if (!isRecord(value)) throw new BadRequestException(message);
  const keys = Reflect.ownKeys(value);
  if (keys.some(key => typeof key !== "string")) throw new BadRequestException(message);
  for (const key of keys as string[]) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || descriptor.enumerable !== true || !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
      throw new BadRequestException(message);
    }
  }
}
function canonicalInstant(value: unknown): Date {
  if (typeof value !== "string") throw new BadRequestException("expectedUpdatedAt is required when preferences already exist.");
  const date = new Date(value);
  if (!Number.isFinite(date.getTime()) || date.toISOString() !== value) {
    throw new BadRequestException("expectedUpdatedAt must be a canonical UTC timestamp.");
  }
  return date;
}
function validatePatch(value: unknown): CommunicationPreferenceInput {
  assertPlainDataRecord(value, "Communication preference categories are invalid.");
  if (Object.keys(value).some(key => !["academic", "finance", "service", "system"].includes(key))) {
    throw new BadRequestException("Communication preference categories are invalid.");
  }
  for (const category of Object.keys(value)) {
    assertPlainDataRecord(value[category], "Communication preference category values must be plain data objects.");
  }
  try {
    // The policy helper validates all category/channel keys and boolean values.
    normalizeCommunicationPreferences(value);
    return value as CommunicationPreferenceInput;
  } catch {
    throw new BadRequestException("Communication preference patch contains an invalid or unsupported category, channel or value.");
  }
}

@Injectable()
export class CommunicationPreferencesService {
  constructor(
    private readonly mongo: MongoService,
    private readonly context: TenantContextService,
    private readonly authorization: AuthorizationService,
    private readonly collections: TenantMongoCollectionFactory,
    private readonly outbox: OutboxWriter
  ) {}

  private get preferences(): TenantMongoCollection<CommunicationPreferenceDocument> {
    return this.collections.forCollection<CommunicationPreferenceDocument>("tenant_communication_preferences");
  }

  async getMine() {
    const context = this.context.require();
    this.authorization.assertCurrentAllowed(
      { type: "communication-preferences", id: context.subjectId, tenantId: context.tenantId },
      "communications.preference.read",
      { requiredPermissions: ["communications.preference.read"] }
    );
    const current = await this.preferences.findOne({ subjectId: context.subjectId });
    return {
      preferences: current?.preferences ?? normalizeCommunicationPreferences(),
      updatedAt: current?.updatedAt.toISOString() ?? null,
      schemaVersion: 1 as const
    };
  }

  async updateMine(input: UpdateCommunicationPreferencesInput) {
    const context = this.context.require();
    this.authorization.assertCurrentAllowed(
      { type: "communication-preferences", id: context.subjectId, tenantId: context.tenantId },
      "communications.preference.update",
      { requiredPermissions: ["communications.preference.update"] }
    );
    assertPlainDataRecord(input, "A communication preference update object is required.");
    if (Object.keys(input).some(key => !["preferences", "expectedUpdatedAt"].includes(key)) ||
        !Object.prototype.hasOwnProperty.call(input, "preferences")) {
      throw new BadRequestException("A communication preference update object is required.");
    }
    const patch = validatePatch(input.preferences);
    return this.mongo.withTransaction(async session => {
      const current = await this.preferences.findOne({ subjectId: context.subjectId }, session);
      if (current) {
        const expected = canonicalInstant(input.expectedUpdatedAt);
        if (expected.getTime() !== current.updatedAt.getTime()) {
          throw new ConflictException("Communication preferences changed before update; reload and retry.");
        }
      } else if (input.expectedUpdatedAt !== undefined) {
        throw new ConflictException("Communication preferences do not yet exist; reload before creating them.");
      }
      const base = current?.preferences ?? normalizeCommunicationPreferences();
      const mergedInput = Object.fromEntries(COMMUNICATION_CATEGORIES.map(category => [
        category,
        { ...base[category], ...(patch[category] ?? {}) }
      ]));
      const merged = normalizeCommunicationPreferences(mergedInput);
      const now = new Date(Math.max(Date.now(), (current?.updatedAt.getTime() ?? 0) + 1));
      if (current) {
        const result = await this.preferences.updateOne(
          { subjectId: context.subjectId, updatedAt: current.updatedAt },
          { $set: { preferences: merged, updatedAt: now, updatedBy: context.subjectId, schemaVersion: 1 } },
          session
        );
        if (result.modifiedCount !== 1) throw new ConflictException("Communication preferences changed before update; reload and retry.");
      } else {
        try {
          await this.preferences.insertOne({
            _id: "communication-preferences:" + context.tenantId + ":" + context.subjectId,
            tenantId: context.tenantId,
            subjectId: context.subjectId,
            schemaVersion: 1,
            preferences: merged,
            updatedAt: now,
            updatedBy: context.subjectId
          }, session);
        } catch (error) {
          if ((error as { code?: number }).code === 11000) {
            throw new ConflictException("Communication preferences were created concurrently; reload and retry.");
          }
          throw error;
        }
      }
      await this.outbox.append({
        eventType: "communications.preferences.updated",
        schemaVersion: 1,
        aggregateType: "communication-preferences",
        aggregateId: context.subjectId,
        payload: { changedCategories: Object.keys(patch), updatedBy: context.subjectId }
      }, session);
      return { preferences: merged, updatedAt: now.toISOString(), schemaVersion: 1 as const };
    });
  }
}
