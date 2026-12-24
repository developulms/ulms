import { Module } from "@nestjs/common";
import {
  MAC_SECRET_RESOLVER,
  MacCredentialBroker,
  UnconfiguredMacSecretResolver
} from "./mac-credential-broker";

@Module({
  providers: [
    UnconfiguredMacSecretResolver,
    { provide: MAC_SECRET_RESOLVER, useExisting: UnconfiguredMacSecretResolver },
    MacCredentialBroker
  ],
  exports: [MacCredentialBroker]
})
export class MacCredentialBrokerModule {}
