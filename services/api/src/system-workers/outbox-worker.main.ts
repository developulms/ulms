import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { OutboxWorkerService } from "../events/outbox-worker.service";
import { OutboxRuntimeModule } from "./outbox-runtime.module";
import { systemWorkerVerifierOptionsFromEnvironment } from "./mongo-system-worker-credential-verifier";

function boundedInteger(name: string, raw: string | undefined, fallback: number, min: number, max: number): number {
  if (raw === undefined || raw === "") return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`${name} must be an integer between ${min} and ${max}.`);
  }
  return value;
}

async function main(): Promise<void> {
  const credential = process.env.SYSTEM_WORKER_CREDENTIAL;
  if (!credential || credential !== credential.trim() || credential.length > 8192) {
    throw new Error("SYSTEM_WORKER_CREDENTIAL must be injected by the deployment secret manager.");
  }
  if (process.env.ULMS_AGENT_ENABLED === "true" && !process.env.AGENT_WORKER_MONGODB_URI) {
    throw new Error("AGENT_WORKER_MONGODB_URI is required when ULMS_AGENT_ENABLED=true.");
  }
  if (!process.env.SYSTEM_WORKER_MONGODB_URI) {
    throw new Error("SYSTEM_WORKER_MONGODB_URI must be provided; the worker never uses the API database URI.");
  }
  if (!systemWorkerVerifierOptionsFromEnvironment()) {
    throw new Error("SYSTEM_WORKER_ISSUER, SYSTEM_WORKER_AUDIENCE and HTTPS SYSTEM_WORKER_JWKS_URI are required.");
  }
  const batchSize = boundedInteger("SYSTEM_WORKER_BATCH_SIZE", process.env.SYSTEM_WORKER_BATCH_SIZE, 10, 1, 100);
  const app = await NestFactory.createApplicationContext(OutboxRuntimeModule, { logger: ["error", "warn"] });
  app.enableShutdownHooks();

  try {
    const worker = app.get(OutboxWorkerService);
    const result = await worker.dispatchBatch(credential, batchSize);
    process.stdout.write(JSON.stringify({ status: "completed", ...result }) + "\n");
  } finally {
    await app.close();
  }
}

void main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Unknown worker runtime failure.";
  process.stderr.write(`ULMS system-worker execution failed: ${message}\n`);
  process.exitCode = 1;
});
