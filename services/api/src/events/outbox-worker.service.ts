import { Injectable } from "@nestjs/common";
import { SystemWorkerAuditService } from "../system-workers/system-worker-audit.service";
import { SystemWorkerContextService } from "../system-workers/system-worker-context.service";
import { OutboxDispatcher } from "./outbox.dispatcher";

export interface OutboxDispatchBatchResult {
  readonly claimed: number;
  readonly published: number;
  readonly retried: number;
  readonly deadLettered: number;
}

/**
 * Privileged outbox entry point. The dispatcher is never called directly by
 * an HTTP request or an unauthenticated scheduler: every batch requires a
 * short-lived, verified system-worker credential and an auditable lifecycle.
 */
@Injectable()
export class OutboxWorkerService {
  constructor(
    private readonly workerContext: SystemWorkerContextService,
    private readonly audit: SystemWorkerAuditService,
    private readonly dispatcher: OutboxDispatcher
  ) {}

  async dispatchBatch(
    credential: string,
    limit = 10
  ): Promise<OutboxDispatchBatchResult> {
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      throw new Error("Outbox dispatch limit must be between 1 and 100.");
    }

    return this.workerContext.runVerified(credential, async (identity) => {
      this.workerContext.assertPermission("outbox.dispatch");
      this.workerContext.assertPermission("audit.write");
      this.workerContext.assertPermission("agent.execute");

      const resourceType = "outbox-batch";
      const resourceId = identity.correlationId;
      await this.audit.append(
        "outbox.dispatch",
        resourceType,
        resourceId,
        "started"
      );

      let result: OutboxDispatchBatchResult;
      try {
        result = await this.dispatcher.dispatchBatch(limit);
      } catch (operationError) {
        try {
          await this.audit.append(
            "outbox.dispatch",
            resourceType,
            resourceId,
            "failed"
          );
        } catch (auditError) {
          throw new AggregateError(
            [operationError, auditError],
            "Outbox dispatch failed and its failure audit could not be recorded."
          );
        }
        throw operationError;
      }

      // A success-audit failure is deliberately surfaced: operators must not
      // mistake a published batch without its required audit record as complete.
      await this.audit.append(
        "outbox.dispatch",
        resourceType,
        resourceId,
        "succeeded"
      );
      return result;
    });
  }
}
