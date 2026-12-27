import { Module } from "@nestjs/common";
import { MongoModule } from "../database/mongo.module";
import { MacDeploymentOperationService } from "./mac-deployment-operation.service";

@Module({
  imports: [MongoModule],
  providers: [MacDeploymentOperationService],
  exports: [MacDeploymentOperationService]
})
export class MacDeploymentOperationModule {}
