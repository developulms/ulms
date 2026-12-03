import { NestFactory } from "@nestjs/core";
import { AppModule } from "../../app.module";
import { MigrationRunner } from "./migration-runner";
import { ULMS_MIGRATIONS } from "./registry";

async function run(): Promise<void> {
  const application = await NestFactory.createApplicationContext(AppModule, {
    logger: ["error", "warn", "log"]
  });
  try {
    const runner = application.get(MigrationRunner);
    const applied = await runner.runPending(ULMS_MIGRATIONS);
    console.info(`ULMS migrations complete. Applied versions: ${applied.join(", ") || "none"}`);
  } finally {
    await application.close();
  }
}

void run().catch((error: unknown) => {
  console.error("ULMS migration execution failed.", error);
  process.exitCode = 1;
});
