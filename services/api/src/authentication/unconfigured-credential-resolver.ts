import { Injectable } from "@nestjs/common";
import { TrustedCredentialResolver } from "./credential-resolver";

@Injectable()
export class UnconfiguredCredentialResolver implements TrustedCredentialResolver {
  isConfigured(): boolean {
    return false;
  }

  async resolve(_credential: string) {
    // Fail closed until a verified identity-provider/session adapter is installed.
    return null;
  }
}
