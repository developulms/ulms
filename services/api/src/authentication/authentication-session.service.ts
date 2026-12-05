import { Injectable, UnauthorizedException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { UlmsAuthenticatedPrincipal } from "../tenancy/tenant.types";
import { MongoTokenRevocationService } from "./mongo-token-revocation.service";

@Injectable()
export class AuthenticationSessionService {
  constructor(private readonly revocations: MongoTokenRevocationService) {}

  async logoutAll(principal: UlmsAuthenticatedPrincipal): Promise<{ loggedOut: true; allSessions: true }> {
    if (!principal.tokenId || !Number.isSafeInteger(principal.tokenExpiresAt) ||
        typeof principal.tokenExpiresAt !== "number") {
      throw new UnauthorizedException("The authenticated credential cannot be revoked.");
    }

    await this.revocations.revokeAllForSubject({
      subjectId: principal.subjectId,
      actorId: principal.subjectId,
      reason: "User requested logout from all sessions",
      correlationId: randomUUID(),
      revokedBefore: new Date()
    });
    return { loggedOut: true, allSessions: true };
  }

  async logout(principal: UlmsAuthenticatedPrincipal): Promise<{ loggedOut: true }> {
    if (!principal.tokenId || !Number.isSafeInteger(principal.tokenExpiresAt) ||
        typeof principal.tokenExpiresAt !== "number") {
      throw new UnauthorizedException("The authenticated credential cannot be revoked.");
    }

    await this.revocations.revoke({
      tokenId: principal.tokenId,
      subjectId: principal.subjectId,
      actorId: principal.subjectId,
      reason: "User logout",
      correlationId: randomUUID(),
      expiresAt: new Date(principal.tokenExpiresAt * 1000)
    });
    return { loggedOut: true };
  }
}
