import { Module } from "@nestjs/common";
import { HealthController } from "./health.controller";
import { MongoModule } from "./database/mongo.module";

@Module({ imports: [MongoModule], controllers: [HealthController], providers: [] })
export class AppModule {}
