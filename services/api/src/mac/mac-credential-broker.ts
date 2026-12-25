import { Inject, Injectable } from "@nestjs/common";

export const MAC_SECRET_RESOLVER = Symbol("MAC_SECRET_RESOLVER");

export type MacCredentialEnvironment = "development" | "preview" | "staging" | "production";

export interface MacCredentialScope {
  readonly tenantId: string;
  readonly providerId: string;
  readonly accountId: string;
  readonly environment: MacCredentialEnvironment;
  readonly permission: string;
}

export interface MacSecretResolver {
  resolve(reference: string, scope: Readonly<MacCredentialScope>): Promise<Uint8Array>;
}

/** Just-in-time secret access with strict tenant/provider/account/environment binding. */
@Injectable()
export class MacCredentialBroker {
  constructor(@Inject(MAC_SECRET_RESOLVER) private readonly resolver: MacSecretResolver) {}

  async withCredential<T>(
    reference: string,
    scope: MacCredentialScope,
    use: (secret: Uint8Array) => Promise<T>
  ): Promise<T> {
    this.validateScope(scope);
    if (typeof use !== "function") throw new TypeError("A credential consumer callback is required.");

    const expectedPrefix = [
      "vault://ulms/tenants", encodeURIComponent(scope.tenantId), "providers",
      encodeURIComponent(scope.providerId), encodeURIComponent(scope.accountId), scope.environment
    ].join("/");
    const pattern = /^vault:\/\/ulms\/tenants\/([A-Za-z0-9][A-Za-z0-9._:-]{0,127})\/providers\/([a-z][a-z0-9-]{0,63})\/([A-Za-z0-9][A-Za-z0-9._:-]{0,127})\/(development|preview|staging|production)\/([A-Za-z0-9][A-Za-z0-9._-]{0,127})$/;
    const match = typeof reference === "string" ? pattern.exec(reference) : null;
    if (!match || match[1] !== scope.tenantId || match[2] !== scope.providerId ||
        match[3] !== scope.accountId || match[4] !== scope.environment ||
        !reference.startsWith(expectedPrefix + "/")) {
      throw new Error("Credential reference does not match the requested tenant/provider/account/environment scope.");
    }

    const secret = await this.resolver.resolve(reference, Object.freeze({ ...scope }));
    if (!(secret instanceof Uint8Array) || secret.byteLength < 1 || secret.byteLength > 65_536) {
      if (secret instanceof Uint8Array) secret.fill(0);
      throw new Error("Secret resolver returned an invalid credential buffer.");
    }

    try {
      return await use(secret);
    } finally {
      secret.fill(0);
    }
  }

  private validateScope(scope: MacCredentialScope): void {
    if (!scope || typeof scope !== "object" ||
        !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(scope.tenantId) ||
        !/^[a-z][a-z0-9-]{0,63}$/.test(scope.providerId) ||
        !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(scope.accountId) ||
        !["development", "preview", "staging", "production"].includes(scope.environment) ||
        !/^[a-z][a-z0-9.-]{0,127}$/.test(scope.permission)) {
      throw new TypeError("Credential scope is invalid.");
    }
  }
}

/** Safe default: deployment remains disabled without an approved secret-manager adapter. */
export class UnconfiguredMacSecretResolver implements MacSecretResolver {
  async resolve(): Promise<Uint8Array> {
    throw new Error("MAC credential broker is not configured with an approved secret-manager adapter.");
  }
}
