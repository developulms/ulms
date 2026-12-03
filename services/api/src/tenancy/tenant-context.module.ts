import { Global, Module } from "@nestjs/common";
import { APP_GUARD, APP_INTERCEPTOR } from "@nestjs/core";
import { MongoModule } from "../database/mongo.module";
import { TenantContextGuard } from "./tenant-context.guard";
import { TenantContextInterceptor } from "./tenant-context.interceptor";
import { TenantContextService } from "./tenant-context.service";
import { TenantMongoCollectionFactory } from "./tenant-mongo-collection.factory";

@Global()
@Module({
  imports: [MongoModule],
  providers: [
    TenantContextService,
    TenantMongoCollectionFactory,
    { provide: APP_GUARD, useClass: TenantContextGuard },
    { provide: APP_INTERCEPTOR, useClass: TenantContextInterceptor }
  ],
  exports: [TenantContextService, TenantMongoCollectionFactory]
})
export class TenantContextModule {}
