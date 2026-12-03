import { SetMetadata } from "@nestjs/common";

export const ACCESS_REQUIREMENTS = "ulms:access-requirements";

export interface AccessRequirements {
  readonly permissions?: readonly string[];
  readonly anyRoles?: readonly string[];
}

export const RequireAccess = (requirements: AccessRequirements): MethodDecorator & ClassDecorator =>
  SetMetadata(ACCESS_REQUIREMENTS, requirements);
