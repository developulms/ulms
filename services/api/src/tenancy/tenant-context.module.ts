import { Global, Module } from "@nestjs/common";
import { APP_GUARD, APP_INTERCEPTOR } from "@nestjs/core";
import { MongoModule } from "../database/mongo.module";
import { TenantContextGuard } from "./tenant-context.guard";
import { TenantContextInterceptor } from "./tenant-context.interceptor";
import { TenantContextService } from "./tenant-context.service";
import { TenantMongoCollectionFactory } from "./tenant-mongo-collection.factory";
import { AuthorizationGuard } from "../authorization/authorization.guard";
import { AuthorizationService } from "../authorization/authorization.service";

@Global()
@Module({
  imports: [MongoModule],
  providers: [
    TenantContextService,
    TenantMongoCollectionFactory,
    AuthorizationService,
    { provide: APP_GUARD, useClass: TenantContextGuard },
    { provide: APP_GUARD, useClass: AuthorizationGuard },
    { provide: APP_INTERCEPTOR, useClass: TenantContextInterceptor }
  ],
  exports: [TenantContextService, TenantMongoCollectionFactory, AuthorizationService]
})
export class TenantContextModule {}
