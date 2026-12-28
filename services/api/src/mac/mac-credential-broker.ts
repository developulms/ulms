import { Inject, Injectable } from "@nestjs/common";
import { types as utilTypes } from "node:util";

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
    const safeScope = this.snapshotScope(scope);
    if (typeof use !== "function") throw new TypeError("A credential consumer callback is required.");

    const expectedPrefix = [
      "vault://ulms/tenants", encodeURIComponent(safeScope.tenantId), "providers",
      encodeURIComponent(safeScope.providerId), encodeURIComponent(safeScope.accountId), safeScope.environment
    ].join("/");
    const pattern = /^vault:\/\/ulms\/tenants\/([A-Za-z0-9][A-Za-z0-9._:-]{0,127})\/providers\/([a-z][a-z0-9-]{0,63})\/([A-Za-z0-9][A-Za-z0-9._:-]{0,127})\/(development|preview|staging|production)\/([A-Za-z0-9][A-Za-z0-9._-]{0,127})$/;
    const match = typeof reference === "string" ? pattern.exec(reference) : null;
    if (!match || match[1] !== safeScope.tenantId || match[2] !== safeScope.providerId ||
        match[3] !== safeScope.accountId || match[4] !== safeScope.environment ||
        !reference.startsWith(expectedPrefix + "/")) {
      throw new Error("Credential reference does not match the requested tenant/provider/account/environment scope.");
    }

    const secret = await this.resolver.resolve(reference, safeScope);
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

  private snapshotScope(input: unknown): Readonly<MacCredentialScope> {
    if (!input || typeof input !== "object" || utilTypes.isProxy(input) ||
        (Object.getPrototypeOf(input) !== Object.prototype && Object.getPrototypeOf(input) !== null)) {
      throw new TypeError("Credential scope is invalid.");
    }
    const keys = Reflect.ownKeys(input);
    const expected = ["tenantId", "providerId", "accountId", "environment", "permission"];
    if (keys.length !== expected.length || expected.some(key => !keys.includes(key))) {
      throw new TypeError("Credential scope must contain exactly the required fields.");
    }
    const values: Record<string, unknown> = {};
    for (const key of expected) {
      const descriptor = Object.getOwnPropertyDescriptor(input, key);
      if (!descriptor || !descriptor.enumerable || !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
        throw new TypeError("Credential scope fields must be enumerable own data properties.");
      }
      values[key] = descriptor.value;
    }
    if (typeof values.tenantId !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(values.tenantId) ||
        typeof values.providerId !== "string" || !/^[a-z][a-z0-9-]{0,63}$/.test(values.providerId) ||
        typeof values.accountId !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(values.accountId) ||
        typeof values.environment !== "string" || !["development", "preview", "staging", "production"].includes(values.environment) ||
        typeof values.permission !== "string" || !/^[a-z][a-z0-9.-]{0,127}$/.test(values.permission)) {
      throw new TypeError("Credential scope is invalid.");
    }
    return Object.freeze({
      tenantId: values.tenantId,
      providerId: values.providerId,
      accountId: values.accountId,
      environment: values.environment as MacCredentialEnvironment,
      permission: values.permission
    });
  }
}

/** Safe default: deployment remains disabled without an approved secret-manager adapter. */
export class UnconfiguredMacSecretResolver implements MacSecretResolver {
  async resolve(): Promise<Uint8Array> {
    throw new Error("MAC credential broker is not configured with an approved secret-manager adapter.");
  }
}
