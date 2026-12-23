# ULMS Provider Adapter Contract

**Status:** Architecture specification; implementation and provider certification pending.

## Purpose

Define a stable interface between MAC orchestration and provider-specific deployment mechanisms. Product services must not import provider SDKs or branch on vendor names. Provider SDKs belong inside adapters.

## Core model

```ts
type Capability =
  | "static-web" | "spa-fallback" | "custom-domain" | "managed-tls"
  | "node-runtime" | "oci-runtime" | "long-running-process"
  | "scheduled-jobs" | "websockets" | "private-network"
  | "managed-mongodb" | "object-storage" | "queue"
  | "secret-manager" | "metrics" | "logs" | "snapshots";

type Readiness =
  | "unavailable" | "unconfigured" | "configured" | "blocked"
  | "ready" | "deploying" | "deployed" | "failed" | "rolled-back";

interface ProviderTarget {
  providerId: string;       // catalogue identifier, not a credential
  accountRef: string;      // opaque secret-manager/account reference
  region?: string;
  projectRef?: string;
  environment: "development" | "test" | "staging" | "production";
  component: "web" | "api" | "worker" | "database" | "identity" | "observability";
}

interface CapabilityEvidence {
  capability: Capability;
  supported: boolean;
  evidence: string;        // plan/API evidence reference, never secret content
  checkedAt: string;
  expiresAt?: string;
  constraints?: Record<string, string | number | boolean>;
}

interface DeploymentSpec {
  schemaVersion: "ulms.deploy/v1";
  releaseId: string;
  sourceCommit: string;
  artifactDigest: string;
  targets: ProviderTarget[];
  topology: Array<{
    component: ProviderTarget["component"];
    targetKey: string;
    dependsOn: string[];
  }>;
  configurationRef: string; // opaque reference to encrypted, environment-scoped config
  migrationPlanRef?: string;
  approvalRefs: string[];
}

interface OperationResult {
  operationId: string;
  status: Readiness;
  providerRequestIds: string[];
  releaseId?: string;
  artifactDigest?: string;
  outputs?: Record<string, string>; // non-secret URLs/identifiers only
  diagnostics: Array<{ code: string; message: string; remediation?: string }>;
  startedAt: string;
  completedAt?: string;
}

interface ProviderAdapter {
  readonly id: string;
  readonly version: string;
  discoverCapabilities(target: ProviderTarget): Promise<CapabilityEvidence[]>;
  validateCredentials(target: ProviderTarget): Promise<OperationResult>;
  preflight(spec: DeploymentSpec): Promise<OperationResult>;
  plan(spec: DeploymentSpec): Promise<OperationResult>;
  provision(spec: DeploymentSpec, planId: string): Promise<OperationResult>;
  deploy(spec: DeploymentSpec): Promise<OperationResult>;
  health(spec: DeploymentSpec): Promise<OperationResult>;
  status(operationId: string): Promise<OperationResult>;
  logs(operationId: string, from: string, to: string): Promise<OperationResult>;
  rollback(releaseId: string, targetReleaseId: string): Promise<OperationResult>;
}
```

The interface is illustrative until it is implemented and reviewed against the repository's language, API conventions and security architecture. Adapter methods must use authenticated server-side calls, bounded timeouts, durable operation state and idempotency keys. Do not expose raw provider SDK objects to MAC clients.

## Orchestrator responsibilities

1. Authenticate the actor and authorise the requested environment/component action.
2. Resolve opaque account and secret references through an approved secret manager.
3. Load adapter by catalogue ID and verify adapter version and policy.
4. Discover capabilities and reject expired or unsupported evidence.
5. Validate the topology graph and component dependency order.
6. Generate a plan/diff and require configured approvals.
7. Create immutable artifact and release records.
8. Execute idempotent operations with durable job state and audit events.
9. Run component health and end-to-end acceptance gates.
10. Promote only after policy gates pass; otherwise halt and roll back safe application releases.
11. Preserve migration, database restore and infrastructure-destruction operations as separately approved workflows.

## Topology rules

- Static shared hosting is a web target only unless its exact plan proves additional runtime capabilities.
- API and worker components require supported Node.js/OCI runtime, process lifecycle, health checks, secrets, network access and logging.
- Database is provisioned/connected separately and must support the configured MongoDB topology and recovery requirements.
- Identity and integrations are external dependencies with independent readiness checks.
- One environment can span multiple providers. The topology graph and dependency health determine readiness, not a single provider status.

## Secret handling

Secret values are never returned by adapter methods, written to logs, put into artifacts, included in deployment outputs or sent to browser clients. Store only opaque references in deployment specs. Use short-lived scoped credentials where supported. Redact provider errors before persisting or displaying them.

## Certification levels

- **planned:** design only.
- **implemented:** adapter exists and passes unit/contract tests.
- **tested:** sandbox integration, failure, retry and recovery tests pass.
- **certified:** security review, capability evidence, operational runbook and release acceptance tests pass for a named provider plan/service/region/version.

Certification is specific to service type and plan. "Namecheap supported" is not meaningful without identifying whether it is static SFTP, FTPS or a verified application runtime plan.

## Acceptance criteria

- A fake provider passes the adapter contract test suite.
- Each adapter advertises only verified capabilities.
- Unsupported capabilities block preflight with actionable reasons.
- Duplicate requests with the same idempotency key do not create duplicate resources/releases.
- Provider timeouts and partial failures are resumable and observable.
- Secret canaries never appear in API responses, logs, browser bundles or artifacts.
- Release health cannot become deployed while any required component or E2E gate is blocked/failed.
- Application rollback does not claim database rollback.
