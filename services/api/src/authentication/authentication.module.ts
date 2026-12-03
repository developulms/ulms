import { Global, Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { AuthenticationGuard } from "./authentication.guard";
import { TRUSTED_CREDENTIAL_RESOLVER } from "./credential-resolver";
import { UnconfiguredCredentialResolver } from "./unconfigured-credential-resolver";

@Global()
@Module({
  providers: [
    UnconfiguredCredentialResolver,
    {
      provide: TRUSTED_CREDENTIAL_RESOLVER,
      useExisting: UnconfiguredCredentialResolver
    },
    {
      provide: APP_GUARD,
      useFactory: (guard: AuthenticationGuard) => guard,
      inject: [AuthenticationGuard]
    },
    AuthenticationGuard
  ],
  exports: [TRUSTED_CREDENTIAL_RESOLVER]
})
export class AuthenticationModule {}
