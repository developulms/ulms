import { SetMetadata } from "@nestjs/common";

/** Require recent MFA evidence from the trusted OIDC resolver, never from client input. */
export const REQUIRE_MFA = "ulms:require-mfa";
export const RequireMfa = (): MethodDecorator & ClassDecorator => SetMetadata(REQUIRE_MFA, true);
