import { Global, Module } from "@nestjs/common";
import { AgentWorkerMongoService } from "./agent-worker-mongo.service";

@Global()
@Module({
  providers: [AgentWorkerMongoService],
  exports: [AgentWorkerMongoService]
})
export class AgentWorkerMongoModule {}
