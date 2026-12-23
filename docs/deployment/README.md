# ULMS deployment capability and provider adapter strategy

**Status:** Foundation specification; provider accounts and credentials are not assumed to exist.  
**Primary repository:** `developulms/ulms`  
**Frontend build:** `pnpm install --frozen-lockfile`, then `pnpm --filter @ulms/web build`; Vite output is `apps/web/dist`.

## Objective

Make ULMS deployable across hosting environments without coupling the product to one vendor. Provider absence must not prevent development, build validation, artifact creation, configuration validation or preparation of deployment adapters. It must prevent only the external action that genuinely requires the provider's credentials/account.

## Provider capability matrix

| Provider / class | Intended mechanism | Required external prerequisites | Current state |
|---|---|---|---|
| Vercel | Vercel CLI / Git integration; preview and production | Vercel project, org/project IDs, access token, configured environment variables/domains | Workflow template and instructions; not connected or deployed |
| Namecheap shared hosting | SFTP or FTPS artifact upload | Hosting plan with supported protocol, hostname, username/password or key, target document root, DNS | Provider-neutral SFTP/FTPS workflow template; not connected |
| Bluehost shared hosting | SFTP or FTPS artifact upload | Hosting plan with supported protocol, hostname, username/password or key, target document root, DNS | Provider-neutral SFTP/FTPS workflow template; not connected |
| GitHub Pages | GitHub Actions artifact deployment | Pages enabled for repository | Candidate adapter; not enabled |
| Cloudflare Pages / Netlify / Render | Provider Git integration or CLI/API | Provider project and credentials as applicable | Future adapters; not configured |

Namecheap and Bluehost products/plans differ. Never assume a provider supports SSH/SFTP, FTPS, Node server hosting, persistent workers, WebSockets or a particular document root. Confirm the selected plan's actual capabilities before choosing an architecture.

## Deployment targets and architecture

ULMS is a monorepo. The frontend is a Vite static web/PWA build. The NestJS/Fastify API, background workers, MongoDB replica set and durable event infrastructure are separate runtime concerns. Uploading `apps/web/dist` to shared hosting deploys only the static frontend; it does not deploy the API, workers, MongoDB or identity provider.

A static frontend can be hosted on shared hosting if the plan supports static files and SPA fallback routing. API services requiring Node.js, long-running workers, WebSockets, scheduled tasks or private networking need a compatible application runtime. MongoDB must remain a separately managed secure service; never place database credentials in frontend bundles.

## Security and deployment controls

- Secrets belong in GitHub Actions secrets/environments or a provider's secret manager, never committed files, client-side Vite variables, build artifacts or logs.
- Public Vite variables are bundled into browser assets. Never store private keys, MongoDB URIs, provider tokens or privileged credentials in `VITE_*` values.
- Use separate preview/staging/production environments and least-privilege credentials.
- Require successful CI, typecheck, tests, build, dependency/security checks and deployment artifact verification before production.
- Production deploys must be protected by GitHub Environment approvals/branch rules configured by repository administrators.
- Use atomic/rollback-capable releases where the provider supports them; preserve the previous release until the new release passes smoke checks.
- Verify SPA route fallback, HTTPS, PWA manifest/service worker, cache policy, API origin, CORS, OIDC redirect URIs, cookie policy and custom-domain DNS.
- Never automatically run database migrations with destructive behavior during static frontend deployment. Backend migrations require their own reviewed release plan.
- A missing provider secret must produce a clear **deployment pending** result, not a false success or a silent no-op.

## Repository automation

The workflow templates in `.github/workflows/` are manual-dispatch entry points. They do not execute external deployment until the required secrets are configured. They should be tested with provider credentials only after the owner has connected the corresponding account/project.

### Vercel secrets

- `VERCEL_TOKEN`
- `VERCEL_ORG_ID`
- `VERCEL_PROJECT_ID`

Configure the Vercel project root/build settings for the ULMS web workspace. The workflow uses the CLI to pull the selected environment, build prebuilt output and deploy. Preview and production are separate environments; production must not be used for unreviewed changes.

### Shared hosting secrets

- `SHARED_USER`
- `SHARED_PASSWORD` (or later replace with an SSH deploy key)
- `SHARED_KNOWN_HOSTS` for SFTP: verified SSH host-key line(s) obtained independently from the hosting provider; do not disable host-key verification.
- Hostname and port are manual workflow inputs; they are not secrets.

The shared-hosting workflow supports a manual SFTP or FTPS transfer of the static build to a confirmed document root such as `public_html`. Confirm the correct protocol and path with the host. Do not assume a generic root or overwrite unrelated site files. The initial workflow intentionally does not delete remote files; plan a reviewed stale-asset cleanup separately.

## MAC integration roadmap

MAC is the intended central deployment control plane. The target design is:

1. Provider registry: provider type, account/project reference, environment, region, deployment target and capability flags.
2. Secret references: store only secret-manager references/identifiers in MAC; never retrieve or display secret values in normal UI.
3. Environment mapping: typed, validated, environment-scoped variables; classify public build-time values separately from server-only secrets.
4. Preflight: provider availability, credentials validity, project linkage, build settings, DNS/TLS, runtime compatibility, API reachability and required approvals.
5. Release orchestration: immutable build artifact, commit SHA, release manifest, preview/staging promotion, protected production approval, smoke test and rollback.
6. Audit: append-only actor, approval, target, artifact digest, commit, result and provider request identifiers.
7. Provider adapters: common interface with capabilities, validate, plan, deploy, status, logs, rollback and domain configuration operations. Unsupported operations must report unsupported rather than simulate success.

The existing MAC environment console explicitly reports its API-pending state. Do not claim that provider credentials, Vercel sync, environment management or deployment orchestration are operational until their server-side control plane and acceptance tests exist.

## Readiness states

- **Unavailable:** provider or capability is not present.
- **Unconfigured:** provider is supported but account/project/credentials are absent.
- **Configured:** credentials and target are validated.
- **Ready:** preflight, build and policy checks pass.
- **Deploying:** provider has acknowledged an actual deployment request.
- **Deployed:** provider confirms a deployment ID/URL and post-deploy smoke checks pass.
- **Failed / Rolled back:** failure is recorded and recovery status is explicit.

## References

- [Vite static deployment guide](https://vite.dev/guide/static-deploy.html)
- [Vercel GitHub Actions deployment guide](https://vercel.com/kb/guide/how-can-i-use-github-actions-with-vercel)
- [Vercel deployment methods](https://vercel.com/docs/deployments)


## Universal provider deployment contract

ULMS is a **multi-provider product requirement**. The supported deployment target is not a single vendor. The platform must use a provider-neutral release contract and a set of independently testable adapters. The control plane selects an adapter from declared and verified capabilities, not from a hard-coded preferred vendor.

### Deployment profiles

A deployment target is described by capabilities, not just a provider name:

- **Static web hosting:** serves the Vite/PWA artifact, HTTPS, custom domains and SPA fallback. Examples include Namecheap and Bluehost shared-hosting plans, GitHub Pages, Cloudflare Pages, Netlify and Vercel where the selected plan supports the requirements.
- **Managed application/container runtime:** runs the NestJS/Fastify API and worker processes, supports health checks, environment secrets, persistent/scheduled processes, logs and network access. Examples include Render, Railway and supported AWS, Azure and DigitalOcean services.
- **Virtual machine / Kubernetes / self-hosted:** supports containers or Node.js processes, reverse proxy, TLS, durable worker supervision, network policy and observability.
- **Managed data services:** MongoDB-compatible replica-set service, object storage, queues/cache where required, backups and restore operations. These are separate resources and must not be presumed to exist because an app host is connected.

A provider may support only some profiles. Namecheap or Bluehost shared hosting must not be represented as a full ULMS backend host unless the exact hosting plan is verified to support the required Node.js runtime, process supervision, network access, WebSockets and worker scheduling. Where it does not, MAC must offer a split topology: static frontend on shared hosting and API/worker/database on compatible external services. The split must be explicit in the deployment plan and health report.

### Adapter contract

Every adapter implements the same versioned contract:

1. `discoverCapabilities(account, target)` — return verified capabilities and evidence/expiry, never optimistic assumptions.
2. `validateCredentials(secretReferences)` — validate without returning secret values.
3. `preflight(deploymentSpec)` — check runtime, region, quotas, networking, TLS/DNS, secrets, storage, database reachability, cost estimate and required approvals.
4. `plan(deploymentSpec)` — produce a reviewable, immutable plan with create/update/delete actions.
5. `provision(plan)` — provision only supported resources and report provider operation IDs.
6. `deploy(artifact, releaseManifest)` — deploy immutable artifacts, record digest and provider release identifier.
7. `health(release)` — verify web, API, worker, database, identity and integration health independently.
8. `logs(release, timeRange)` and `status(release)` — surface provider status without fabricating results.
9. `rollback(release, targetRelease)` — restore the previous known-good application release; database rollback is a separate migration/recovery procedure and must never be implied by app rollback.
10. `destroy(plan)` — require explicit approval and a separate destructive plan; never run as part of routine deployment.

Adapters must return structured, typed outcomes: `supported`, `unsupported`, `unconfigured`, `blocked`, `ready`, `running`, `succeeded`, `failed`, `rolled_back`. Every result includes target, environment, adapter/version, timestamp, commit SHA, artifact digest, provider request/release ID and actionable diagnostics. Retries must be idempotent and operation state durable.

### Initial adapter families

| Adapter family | Targets | Mechanism | Boundary |
|---|---|---|---|
| Static SFTP | Namecheap, Bluehost and any verified SFTP host | Build artifact, verified host key, staged upload and atomic release switch where supported | Frontend only; no assumed API/worker hosting |
| Static FTPS | Shared hosts that explicitly provide FTPS | TLS-verified artifact upload and staged publish | Frontend only; never silently downgrade to FTP |
| Vercel | Vercel | CLI/API deployment with preview and production environments | Frontend unless separately proven otherwise |
| Cloudflare Pages / Netlify / GitHub Pages | Supported static providers | Provider CLI/API or Git integration | Frontend and static routing only |
| Container PaaS | Render, Railway and compatible services | OCI image, provider API/CLI, health checks and service configuration | API and workers if service plan supports required runtime |
| Cloud IaaS | AWS, Azure, DigitalOcean and compatible clouds | OpenTofu modules plus cloud-specific bootstrap/registry adapters | Provisioning and runtime; capabilities vary by service |
| VM / Kubernetes | Provider VMs, managed Kubernetes or self-hosted clusters | OpenTofu plus cloud-init/Ansible/Kubernetes manifests | Full stack only after cluster/VM prerequisites pass |

OpenTofu is a candidate shared infrastructure-provisioning engine for providers with supported APIs. It is not a universal application deployer and does not remove the need for provider adapters, provider-specific modules, runtime checks or account credentials. For hosts exposing only SFTP/FTPS, a dedicated artifact-transfer adapter is required. See the [OpenTofu introduction](https://opentofu.org/docs/intro/) and [multi-cloud use cases](https://opentofu.org/docs/intro/use-cases/).

### MAC as the deployment control plane

MAC must become the provider-neutral orchestration plane, not a dashboard that merely stores provider names. Its server-side services must own:

- Provider/account registry, adapter catalogue and capability discovery.
- Environment inventory (development, test, staging, production) and deployment topology graph.
- Secret-manager references and short-lived credential exchange; secret values are never displayed, logged, committed or sent to the browser.
- Versioned deployment specifications and provider-neutral release manifests.
- Plan / diff / cost and policy checks before provisioning.
- Approval gates for production promotion, DNS changes, data migrations, destructive operations and resource deletion.
- Durable job queue, idempotency keys, locks, retries, cancellation and resumable provider operations.
- Deployment history, logs, health checks, alerts, audit trail and rollback controls.
- Drift detection, scheduled compliance checks, credential expiry and provider capability re-validation.
- Multi-provider topology support: a single ULMS environment may intentionally use a static host, separate API host, managed database, identity provider and messaging service from different vendors.

MAC's UI must call authenticated backend APIs. A browser-only console must never hold provider credentials or directly orchestrate privileged infrastructure actions. The existing MAC environment console is documented as API-pending; until its server-side services and acceptance tests exist, it is a design foundation, not an operational deployment controller.

### Autonomous deployment workflow

1. User selects **Deploy ULMS** and an environment in MAC, or enables an approved Git-triggered deployment policy.
2. MAC inspects the requested target(s), discovers capabilities and proposes a topology. If a provider cannot host a required component, MAC recommends a split deployment and identifies the missing capability.
3. MAC validates account linkage, credentials, quotas, DNS/TLS, network paths, secrets, database, identity and policy requirements.
4. MAC builds/tests once and creates immutable, signed or otherwise integrity-verifiable artifacts plus a release manifest tied to a commit SHA.
5. MAC presents a plan including resource changes, costs where available, downtime risk, data migration and rollback boundary.
6. Non-production deployment can proceed under its configured policy. Production, DNS cutover, destructive infrastructure changes and database migrations require their configured approval.
7. Provision infrastructure, apply reviewed non-destructive migrations, deploy API and workers, deploy frontend, then verify service-to-service connectivity.
8. Run smoke tests and end-to-end acceptance tests. Promote traffic only when all required checks pass.
9. Record deployment ID, artifact digest, environment, provider request IDs, test results and audit events. On failure, stop promotion and roll back application artifacts where safe; do not claim database rollback without a separately verified recovery procedure.

### End-to-end acceptance gates

A release is not **deployed/healthy** merely because an upload or provider API call succeeded. The acceptance suite must verify:

- Frontend loads over HTTPS, client-side routes resolve on refresh, static assets and PWA manifest/service worker are valid.
- API liveness and readiness; readiness must fail closed when required dependencies are unavailable.
- Database authentication, TLS, replica-set connectivity, migrations and tenant isolation.
- OIDC discovery, login, callback, token validation, logout, session expiry and role/permission enforcement.
- Core tenant onboarding, user provisioning, academic setup, course enrolment, learning activity, assignment submission, assessment, grading and results workflows using isolated test data.
- Worker/outbox processing, retries, idempotency, dead-letter visibility and scheduled tasks.
- Each enabled integration's authentication, webhook verification, sync, failure handling and audit trail.
- Uploads/object storage, email/notification delivery, realtime features and offline/PWA sync where enabled.
- Backup completion, restore rehearsal, recovery objectives, monitoring, alerting and rollback rehearsal.
- Security checks: secrets not exposed in bundles/logs, CORS/CSRF/cookie policy, TLS, rate limits, least privilege and tenant-boundary tests.

Acceptance reports must distinguish **passed**, **failed**, **blocked by missing provider/service**, **not applicable** and **not tested**. Never count a skipped integration as passed.

### Provider support maturity

Provider support is tracked per adapter and per capability: `planned`, `implemented`, `tested`, `certified`. A provider name in a dropdown is not proof of support. Each certified adapter needs automated contract tests, sandbox integration tests, failure/retry tests, security review and a documented capability matrix.

### Non-negotiable boundaries

- No provider-specific assumption may leak into ULMS business logic or deployment-spec schema.
- No credentials are requested in chat, committed to Git, placed in frontend variables or exposed in MAC UI/logs.
- No deployment may silently degrade to insecure FTP, disable TLS/host-key verification, or bypass tenant/security checks.
- No destructive migration, DNS cutover, data deletion, production publish or infrastructure destruction without explicit approval.
- No green status until the actual provider confirms the release and all required post-deployment checks pass.
