import "reflect-metadata";
import { constants } from "node:fs";
import { open } from "node:fs/promises";
import { NestFactory } from "@nestjs/core";
import { OutboxWorkerService } from "../events/outbox-worker.service";
import { OutboxRuntimeModule } from "./outbox-runtime.module";
import { systemWorkerVerifierOptionsFromEnvironment } from "./mongo-system-worker-credential-verifier";
import { DurableWorkerDaemon } from "./durable-worker-daemon";

function boundedInteger(name: string, raw: string | undefined, fallback: number, min: number, max: number): number {
  if (raw === undefined || raw === "") return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`${name} must be an integer between ${min} and ${max}.`);
  }
  return value;
}

async function readRotatedCredential(): Promise<string> {
  const path = process.env.SYSTEM_WORKER_CREDENTIAL_FILE;
  if (!path || !path.startsWith("/")) {
    throw new Error("SYSTEM_WORKER_CREDENTIAL_FILE must reference an absolute secret-manager mount path.");
  }
  const handle = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW);
  try {
    const stat = await handle.stat();
    if (!stat.isFile() || (stat.mode & 0o077) !== 0 || stat.size < 1 || stat.size > 8192) {
      throw new Error("The mounted system-worker credential file has invalid type, permissions or size.");
    }
    const buffer = Buffer.alloc(8193);
    let total = 0;
    while (total < buffer.length) {
      const { bytesRead } = await handle.read(buffer, total, buffer.length - total, total);
      if (bytesRead === 0) break;
      total += bytesRead;
    }
    if (total < 1 || total > 8192) {
      throw new Error("The mounted system-worker credential is empty or oversized.");
    }
    const credential = buffer.subarray(0, total).toString("utf8").trim();
    if (!credential || credential.length > 8192) {
      throw new Error("The mounted system-worker credential is empty or oversized.");
    }
    return credential;
  } finally {
    await handle.close();
  }
}

async function main(): Promise<void> {
  if (!process.env.AGENT_WORKER_MONGODB_URI || !process.env.SYSTEM_WORKER_MONGODB_URI) {
    throw new Error("Dedicated agent-worker and system-worker MongoDB URIs are required.");
  }
  if (!systemWorkerVerifierOptionsFromEnvironment()) {
    throw new Error("SYSTEM_WORKER_ISSUER, SYSTEM_WORKER_AUDIENCE and HTTPS SYSTEM_WORKER_JWKS_URI are required.");
  }
  const batchSize = boundedInteger("SYSTEM_WORKER_BATCH_SIZE", process.env.SYSTEM_WORKER_BATCH_SIZE, 10, 1, 100);
  const idleDelayMs = boundedInteger("SYSTEM_WORKER_IDLE_DELAY_MS", process.env.SYSTEM_WORKER_IDLE_DELAY_MS, 5_000, 250, 60_000);
  const activeDelayMs = boundedInteger("SYSTEM_WORKER_ACTIVE_DELAY_MS", process.env.SYSTEM_WORKER_ACTIVE_DELAY_MS, 250, 0, 60_000);
  const maximumFailures = boundedInteger("SYSTEM_WORKER_MAX_CONSECUTIVE_FAILURES", process.env.SYSTEM_WORKER_MAX_CONSECUTIVE_FAILURES, 12, 1, 100);
  const maximumBackoffMs = boundedInteger("SYSTEM_WORKER_MAX_BACKOFF_MS", process.env.SYSTEM_WORKER_MAX_BACKOFF_MS, 60_000, 1_000, 300_000);
  const app = await NestFactory.createApplicationContext(OutboxRuntimeModule, { logger: ["error", "warn"] });
  app.enableShutdownHooks();
  const controller = new AbortController();
  const stop = (signal: string) => {
    process.stdout.write(JSON.stringify({ event: "worker.shutdown.requested", signal }) + "\n");
    controller.abort();
  };
  const onSigterm = () => stop("SIGTERM");
  const onSigint = () => stop("SIGINT");
  process.once("SIGTERM", onSigterm);
  process.once("SIGINT", onSigint);

  try {
    const worker = app.get(OutboxWorkerService);
    const daemon = new DurableWorkerDaemon(
      worker,
      { getCredential: readRotatedCredential },
      {
        batchSize, idleDelayMs, activeDelayMs,
        maximumConsecutiveFailures: maximumFailures,
        maximumBackoffMs,
        onBatch: result => process.stdout.write(JSON.stringify({ event: "worker.batch.completed", ...result }) + "\n"),
        onFailure: consecutiveFailures => process.stderr.write(JSON.stringify({ event: "worker.batch.failed", consecutiveFailures }) + "\n")
      }
    );
    process.stdout.write(JSON.stringify({ event: "worker.started", batchSize, idleDelayMs }) + "\n");
    await daemon.run(controller.signal);
    process.stdout.write(JSON.stringify({ event: "worker.stopped" }) + "\n");
  } finally {
    process.removeListener("SIGTERM", onSigterm);
    process.removeListener("SIGINT", onSigint);
    await app.close();
  }
}

void main().catch((error: unknown) => {
  const kind = error instanceof Error ? error.name : "UnknownError";
  process.stderr.write(JSON.stringify({ event: "worker.fatal", kind }) + "\n");
  process.exitCode = 1;
});
