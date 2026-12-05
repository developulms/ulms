import { Global, Module } from "@nestjs/common";
import { SystemWorkerMongoService } from "./system-worker-mongo.service";

@Global()
@Module({
  providers: [SystemWorkerMongoService],
  exports: [SystemWorkerMongoService]
})
export class SystemWorkerMongoModule {}
