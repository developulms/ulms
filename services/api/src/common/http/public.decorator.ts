import { SetMetadata } from "@nestjs/common";

export const IS_PUBLIC_ROUTE = "ulms:is-public-route";

/** Marks infrastructure endpoints that do not require an authenticated tenant. */
export const Public = (): MethodDecorator & ClassDecorator =>
  SetMetadata(IS_PUBLIC_ROUTE, true);
