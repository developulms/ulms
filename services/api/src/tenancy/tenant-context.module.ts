import { Global, Module } from "@nestjs/common";
import { APP_GUARD, APP_INTERCEPTOR } from "@nestjs/core";
import { TenantContextGuard } from "./tenant-context.guard";
import { TenantContextInterceptor } from "./tenant-context.interceptor";
import { TenantContextService } from "./tenant-context.service";

@Global()
@Module({
  providers: [
    TenantContextService,
    { provide: APP_GUARD, useClass: TenantContextGuard },
    { provide: APP_INTERCEPTOR, useClass: TenantContextInterceptor }
  ],
  exports: [TenantContextService]
})
export class TenantContextModule {}
