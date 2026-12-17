import { Db } from "mongodb";
import { defineMigration } from "./define-migration";

export const agentApprovalRequesterIndexMigration = defineMigration({
  version: "0045",
  name: "add-agent-approval-requester-timeline-index",
  async up(database: Db) {
    await database.collection("agent_approvals").createIndex(
      { tenantId: 1, requesterId: 1, createdAt: -1, _id: -1 },
      { name: "ix_agent_approvals_requester_timeline" }
    );
  }
});
