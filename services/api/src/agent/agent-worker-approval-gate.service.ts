import { ConflictException, ForbiddenException, Injectable } from "@nestjs/common";
import { createHash } from "node:crypto";
import { AgentApproval } from "./agent.types";
import { AgentWorkerMongoService } from "./agent-worker-mongo.service";
import { SystemWorkerAuditService } from "../system-workers/system-worker-audit.service";
import { SystemWorkerContextService } from "../system-workers/system-worker-context.service";

@Injectable()
export class AgentWorkerApprovalGateService {
  constructor(
    private readonly mongo: AgentWorkerMongoService,
    private readonly workerContext: SystemWorkerContextService,
    private readonly audit: SystemWorkerAuditService
  ) {}

  async consume(approvalId: string, tenantId: string, expectedToolId: string): Promise<Readonly<Record<string, unknown>>> {
    this.workerContext.require();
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
        expiresAt: { $gt: now },
        consumedAt: { $exists: false }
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
      const consumed = await approvals.updateOne({
        _id: approvalId,
        tenantId,
        toolId: expectedToolId,
        status: "APPROVED",
        payloadDigest: digest,
        expiresAt: { $gt: now },
        consumedAt: { $exists: false },
        decidedBy: { $ne: approval.requesterId }
      }, {
        $set: {
          status: "CONSUMED",
          consumedAt: now,
          consumedBy: this.workerContext.require().workerId,
          updatedAt: now
        }
      });
      if (consumed.matchedCount !== 1) {
        throw new ConflictException("The approval has already been consumed or changed.");
      }
      await this.audit.append("agent.approval.consume", "agent_approval", approvalId, "succeeded");
      return Object.freeze(approval.actionPayload);
    } catch (error) {
      await this.audit.append("agent.approval.consume", "agent_approval", approvalId, "failed");
      throw error;
    }
  }
}
