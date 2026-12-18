import { ConflictException, ForbiddenException, Injectable } from "@nestjs/common";
import { createHash } from "node:crypto";
import { AgentApproval } from "./agent.types";
import { AgentWorkerMongoService } from "./agent-worker-mongo.service";
import { SystemWorkerAuditService } from "../system-workers/system-worker-audit.service";
import { SystemWorkerContextService } from "../system-workers/system-worker-context.service";

function deepFreezeJson<T>(value: T): T {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value as Record<string, unknown>)) deepFreezeJson(child);
  }
  return value;
}

@Injectable()
export class AgentWorkerApprovalGateService {
  constructor(
    private readonly mongo: AgentWorkerMongoService,
    private readonly workerContext: SystemWorkerContextService,
    private readonly audit: SystemWorkerAuditService
  ) {}

  async consume(approvalId: string, tenantId: string, expectedToolId: string): Promise<Readonly<Record<string, unknown>>> {
    const worker = this.workerContext.require();
    this.workerContext.assertPermission("agent.execute");
    this.workerContext.assertPermission("audit.write");
    await this.audit.append("agent.approval.consume", "agent_approval", approvalId, "started");
    try {
      if (!/^[0-9a-f-]{36}$/i.test(approvalId) || !tenantId || tenantId.length > 128 ||
          !/^[a-z][a-z0-9_.-]{1,127}$/.test(expectedToolId)) {
        throw new ForbiddenException("The approval reference is invalid.");
      }
      const approvals = this.mongo.db.collection<AgentApproval>("agent_approvals");
      const now = new Date();
      const approval = await approvals.findOne({
        _id: approvalId,
        tenantId,
        toolId: expectedToolId,
        status: "APPROVED",
        expiresAt: { $gt: now }
      }, {
        projection: {
          _id: 1, tenantId: 1, requesterId: 1, decidedBy: 1,
          toolId: 1, payloadDigest: 1, actionPayload: 1, expiresAt: 1
        },
        maxTimeMS: 5000
      });
      if (!approval || !approval.decidedBy || approval.decidedBy === approval.requesterId) {
        throw new ConflictException("The approval is unavailable, expired, or lacks independent review.");
      }
      const serialized = JSON.stringify(approval.actionPayload);
      const digest = createHash("sha256").update(serialized, "utf8").digest("hex");
      if (digest !== approval.payloadDigest) {
        throw new ForbiddenException("The approved action payload failed integrity verification.");
      }

      // The unique receipt and successful audit record commit atomically. If
      // the audit insert fails, the transaction rolls back the receipt so a
      // retry does not permanently burn an approval without an execution gate
      // success being recorded.
      try {
        await this.mongo.withTransaction(async session => {
          await this.mongo.db.collection<{
            _id: string;
            tenantId: string;
            toolId: string;
            payloadDigest: string;
            consumedAt: Date;
            consumedBy: string;
          }>("agent_approval_consumptions").insertOne({
            _id: approvalId,
            tenantId,
            toolId: expectedToolId,
            payloadDigest: digest,
            consumedAt: now,
            consumedBy: worker.workerId
          }, { session });
          await this.audit.append("agent.approval.consume", "agent_approval", approvalId, "succeeded", session);
        });
      } catch (error) {
        if ((error as { code?: number })?.code === 11000) {
          throw new ConflictException("The approval has already been consumed.");
        }
        throw error;
      }

      // Return a detached, recursively immutable JSON snapshot. A shallow
      // freeze would still let downstream adapters mutate nested approved data.
      return deepFreezeJson(JSON.parse(serialized) as Record<string, unknown>);
    } catch (error) {
      await this.audit.append("agent.approval.consume", "agent_approval", approvalId, "failed");
      throw error;
    }
  }
}
