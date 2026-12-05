import { Injectable } from "@nestjs/common";
import { TrustedSystemWorkerCredentialVerifier } from "./system-worker.types";

/** Fail-closed default: no system-worker credential is trusted until configured. */
@Injectable()
export class UnconfiguredSystemWorkerCredentialVerifier implements TrustedSystemWorkerCredentialVerifier {
  async verify(_credential: string): Promise<null> {
    return null;
  }
}
