import { Module } from "@nestjs/common";
import { MongoModule } from "../database/mongo.module";
import { TenantContextModule } from "../tenancy/tenant-context.module";
import { OutboxModule } from "../events/outbox.module";
import { LearningController } from "./learning.controller";
import { LearningService } from "./learning.service";
import { LearningGradebookController } from "./learning-gradebook.controller";
import { LearningGradebookService } from "./learning-gradebook.service";
import { LearningContentController } from "./learning-content.controller";
import { LearningContentService } from "./learning-content.service";
import { LearningActivityController } from "./learning-activity.controller";
import { LearningActivityService } from "./learning-activity.service";

@Module({
  imports: [MongoModule, TenantContextModule, OutboxModule],
  controllers: [LearningController, LearningGradebookController, LearningContentController, LearningActivityController],
  providers: [LearningService, LearningGradebookService, LearningContentService, LearningActivityService],
  exports: [LearningService, LearningGradebookService, LearningContentService, LearningActivityService]
})
export class LearningModule {}
