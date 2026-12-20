import { Module } from "@nestjs/common";
import { MongoModule } from "../database/mongo.module";
import { TenantContextModule } from "../tenancy/tenant-context.module";
import { OutboxModule } from "../events/outbox.module";
import { LearningController } from "./learning.controller";
import { LearningService } from "./learning.service";
import { LearningGradebookController } from "./learning-gradebook.controller";
import { LearningGradebookService } from "./learning-gradebook.service";

@Module({
  imports: [MongoModule, TenantContextModule, OutboxModule],
  controllers: [LearningController, LearningGradebookController],
  providers: [LearningService, LearningGradebookService],
  exports: [LearningService, LearningGradebookService]
})
export class LearningModule {}
