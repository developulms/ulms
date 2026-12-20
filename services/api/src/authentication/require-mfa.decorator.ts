import { SetMetadata } from "@nestjs/common";

/**
 * Require a recently verified MFA event from the trusted OIDC resolver.
 * The application never trusts a client-supplied MFA flag.
 */
export const REQUIRE_MFA = "ulms:require-mfa";
export const RequireMfa = (): MethodDecorator & ClassDecorator =>
  SetMetadata(REQUIRE_MFA, true);
