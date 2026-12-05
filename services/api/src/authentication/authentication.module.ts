import { Global, Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { MongoModule } from "../database/mongo.module";
import { MongoIdentityDirectory } from "./mongo-identity-directory";
import { MongoTokenRevocationService } from "./mongo-token-revocation.service";
import { AuthenticationSessionService } from "./authentication-session.service";
import { AuthenticationController } from "./authentication.controller";
import { AuthenticationGuard } from "./authentication.guard";
import { TRUSTED_CREDENTIAL_RESOLVER } from "./credential-resolver";
import { TRUSTED_IDENTITY_DIRECTORY } from "./trusted-identity-directory";
import { OidcCredentialResolver, oidcOptionsFromEnvironment } from "./oidc-credential-resolver";
import { UnconfiguredCredentialResolver } from "./unconfigured-credential-resolver";

@Global()
@Module({
  imports: [MongoModule],
  controllers: [AuthenticationController],
  providers: [
    MongoIdentityDirectory,
    MongoTokenRevocationService,
    AuthenticationSessionService,
    {
      provide: TRUSTED_IDENTITY_DIRECTORY,
      useExisting: MongoIdentityDirectory
    },
    UnconfiguredCredentialResolver,
    {
      provide: TRUSTED_CREDENTIAL_RESOLVER,
      useFactory: (directory: MongoIdentityDirectory) => {
        const options = oidcOptionsFromEnvironment();
        return options
          ? new OidcCredentialResolver(options, directory)
          : new UnconfiguredCredentialResolver();
      },
      inject: [TRUSTED_IDENTITY_DIRECTORY]
    },
    { provide: APP_GUARD, useClass: AuthenticationGuard }
  ],
  exports: [TRUSTED_CREDENTIAL_RESOLVER, TRUSTED_IDENTITY_DIRECTORY]
})
export class AuthenticationModule {}
