import { Module } from "@nestjs/common";
import { MongoModule } from "../mongo.module";
import { MigrationRunner } from "./migration-runner";

@Module({
  imports: [MongoModule],
  providers: [MigrationRunner],
  exports: [MigrationRunner]
})
export class MigrationModule {}
