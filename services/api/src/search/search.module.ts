import { Module } from "@nestjs/common";
import { MongoModule } from "../database/mongo.module";
import { TenantContextModule } from "../tenancy/tenant-context.module";
import { CrossDomainSearchController } from "./cross-domain-search.controller";
import { CrossDomainSearchService } from "./cross-domain-search.service";

@Module({
  imports: [MongoModule, TenantContextModule],
  controllers: [CrossDomainSearchController],
  providers: [CrossDomainSearchService],
  exports: [CrossDomainSearchService]
})
export class CrossDomainSearchModule {}
