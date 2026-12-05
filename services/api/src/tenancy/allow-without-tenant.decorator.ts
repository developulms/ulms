import { SetMetadata } from "@nestjs/common";

export const ALLOW_WITHOUT_TENANT = "ulms:allow-without-tenant";

/**
 * Use only for authenticated account/session operations that do not act
 * within a university tenant. AuthenticationGuard still runs.
 */
export const AllowWithoutTenant = () => SetMetadata(ALLOW_WITHOUT_TENANT, true);
