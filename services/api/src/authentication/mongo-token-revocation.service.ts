import { BadRequestException, Injectable, ConflictException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { Document } from "mongodb";
import { MongoService } from "../database/mongo.service";

type TokenRevocationRecord = Document & {
  _id: string;
  subjectId: string;
  actorId: string;
  reason: string;
  correlationId: string;
  revokedAt: Date;
  expiresAt: Date;
};

type SubjectRevocationRecord = Document & {
  _id: string;
  actorId: string;
  reason: string;
  correlationId: string;
  revokedBefore: Date;
  updatedAt: Date;
};

type PlatformAuditEvent = Document & {
  _id: string;
  actorType: string;
  actorId: string;
  action: string;
  resourceType: string;
  resourceId: string;
  outcome: string;
  correlationId: string;
  occurredAt: Date;
};

export interface RevokeAllSubjectSessionsInput {
  readonly subjectId: string;
  readonly actorId: string;
  readonly reason: string;
  readonly correlationId: string;
  readonly revokedBefore: Date;
}

export interface RevokeOidcTokenInput {
  readonly tokenId: string;
  readonly subjectId: string;
  readonly actorId: string;
  readonly reason: string;
  readonly correlationId: string;
  readonly expiresAt: Date;
}

function validIdentifier(value: unknown): value is string {
  return typeof value === "string" &&
    value.length > 0 &&
    value.length <= 128 &&
    value === value.trim();
}

/**
 * Internal revocation writer. It is intentionally not exported from
 * AuthenticationModule; only authenticated session workflows call it.
 */
@Injectable()
export class MongoTokenRevocationService {
  constructor(private readonly mongo: MongoService) {}

  async revokeAllForSubject(input: RevokeAllSubjectSessionsInput): Promise<boolean> {
    if (!input || !validIdentifier(input.subjectId) ||
        !validIdentifier(input.actorId) ||
        !validIdentifier(input.correlationId) ||
        typeof input.reason !== "string" ||
        input.reason.trim().length < 2 ||
        input.reason.trim().length > 500 ||
        !(input.revokedBefore instanceof Date) ||
        !Number.isFinite(input.revokedBefore.getTime())) {
      throw new BadRequestException("Subject session revocation input is invalid.");
    }

    const now = new Date();
    if (input.revokedBefore.getTime() > now.getTime() + 60_000) {
      throw new BadRequestException("Subject revocation cutoff cannot be in the future.");
    }

    try {
      return await this.mongo.withTransaction(async (session) => {
        const collection = this.mongo.db.collection<SubjectRevocationRecord>("platform_subject_revocations");
        const existing = await collection.findOne({ _id: input.subjectId }, { session });
        if (existing && existing.revokedBefore >= input.revokedBefore) return false;

        const record = {
          actorId: input.actorId,
          reason: input.reason.trim(),
          correlationId: input.correlationId,
          revokedBefore: input.revokedBefore,
          updatedAt: now
        };
        if (existing) {
          await collection.updateOne({ _id: input.subjectId }, { $set: record }, { session });
        } else {
          await collection.insertOne({ _id: input.subjectId, ...record }, { session });
        }

        await this.mongo.db.collection<PlatformAuditEvent>("platform_audit_events").insertOne({
          _id: randomUUID(),
          actorType: "identity",
          actorId: input.actorId,
          action: "identity.sessions.revoked",
          resourceType: "identity-subject",
          resourceId: input.subjectId,
          outcome: "succeeded",
          correlationId: input.correlationId,
          occurredAt: now
        }, { session });
        return true;
      });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        const existing = await this.mongo.db.collection<SubjectRevocationRecord>("platform_subject_revocations")
          .findOne({ _id: input.subjectId });
        if (existing && existing.revokedBefore >= input.revokedBefore) return false;
      }
      throw error;
    }
  }

  async revoke(input: RevokeOidcTokenInput): Promise<boolean> {
    if (!input || !validIdentifier(input.tokenId) ||
        !validIdentifier(input.subjectId) ||
        !validIdentifier(input.actorId) ||
        !validIdentifier(input.correlationId) ||
        typeof input.reason !== "string" ||
        input.reason.trim().length < 2 ||
        input.reason.trim().length > 500 ||
        !(input.expiresAt instanceof Date) ||
        !Number.isFinite(input.expiresAt.getTime())) {
      throw new BadRequestException("OIDC token revocation input is invalid.");
    }

    const now = new Date();
    if (input.expiresAt <= now) return false;
    if (input.expiresAt.getTime() > now.getTime() + 3900_000) {
      throw new BadRequestException("Token revocation expiry exceeds the supported access-token lifetime.");
    }

    try {
      return await this.mongo.withTransaction(async (session) => {
        const collection = this.mongo.db.collection<TokenRevocationRecord>("platform_token_revocations");
        const existing = await collection.findOne({ _id: input.tokenId }, { session });
        if (existing) {
          if (existing.subjectId !== input.subjectId) {
            throw new ConflictException("Token identifier is already associated with another subject.");
          }
          return false;
        }

        await collection.insertOne({
          _id: input.tokenId,
          subjectId: input.subjectId,
          actorId: input.actorId,
          reason: input.reason.trim(),
          correlationId: input.correlationId,
          revokedAt: now,
          expiresAt: input.expiresAt
        }, { session });

        await this.mongo.db.collection<PlatformAuditEvent>("platform_audit_events").insertOne({
          _id: randomUUID(),
          actorType: "identity",
          actorId: input.actorId,
          action: "identity.token.revoked",
          resourceType: "oidc-access-token",
          resourceId: input.tokenId,
          outcome: "succeeded",
          correlationId: input.correlationId,
          occurredAt: now
        }, { session });

        return true;
      });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        const existing = await this.mongo.db.collection<TokenRevocationRecord>("platform_token_revocations")
          .findOne({ _id: input.tokenId });
        if (existing?.subjectId === input.subjectId) return false;
      }
      throw error;
    }
  }
}
