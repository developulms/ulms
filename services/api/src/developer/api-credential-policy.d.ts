export type ApiCredentialMetadataInput = {
  credentialId: string; tenantId: string; ownerUserId: string; clientId: string;
  secretHash: string; secretSuffix: string; scopes: string[];
  rateLimit: { requests: number; windowSeconds: number };
  issuedAt: string; expiresAt: string; rotatesCredentialId?: string;
};
export type ApiCredentialMetadata = Readonly<Omit<ApiCredentialMetadataInput, "scopes" | "rateLimit"> & {
  schemaVersion: 1; scopes: readonly string[];
  rateLimit: Readonly<{ requests: number; windowSeconds: number }>; status: "active";
}>;
export type ApiCredentialRevocationInput = {
  credentialId: string; revokedBy: string; revokedAt: string; reason: string; auditReference: string;
};
export function createApiCredentialMetadata(input: ApiCredentialMetadataInput): ApiCredentialMetadata;
export function createApiCredentialRevocation(input: ApiCredentialRevocationInput): Readonly<ApiCredentialRevocationInput & { schemaVersion: 1 }>;
