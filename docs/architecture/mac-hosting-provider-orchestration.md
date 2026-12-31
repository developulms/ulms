# MAC hosting provider orchestration control plane

**Status: architecture and acceptance specification; provider execution is not yet implemented.**

## Purpose

The Master Admin Console (MAC) is the privileged, platform-wide control plane for the complete ULMS hosting, environment and deployment lifecycle. MAC is the authoritative place to configure and operate all connected infrastructure providers and every ULMS deployment. This is not a Vercel-only feature and not an AI-only feature. The Master Admin Dashboard (MAD) consumes read-only operational telemetry; it does not replace MAC as the mutation/control surface.

The provider-neutral design must support Vercel, Namecheap, Bluehost, Hostinger and other hosting, cloud, DNS, registrar, static-site, container and application-runtime providers through versioned adapters. The platform must remain extensible: adding a provider means implementing and certifying an adapter against the shared contract, not rewriting product services or adding vendor-specific branches throughout ULMS.

## Non-negotiable MAC ownership rules

1. **All environment configuration is managed through MAC.** This includes application, API, worker, integration, AI, database connection references, identity, payment, messaging, observability and deployment settings across development, test, preview, staging and production. No product module may establish an independent environment-variable control plane.
2. **All secret values are managed through an approved server-side secret manager.** MAC manages secret references, scope, version, rotation, access policy and synchronization. Plaintext secret values are write-only at the trusted secret boundary and must never be returned to browsers, stored in ordinary configuration documents, emitted to logs/events, placed in Git, or included in deployment plans.
3. **All hosting-provider connections and targets are governed through MAC.** Provider account connections are explicit, independently verified and scoped. A provider catalogue entry is not evidence that a customer account is connected, that credentials are valid, or that a plan supports a capability.
4. **All deployment lifecycle actions are initiated and governed through MAC.** This includes preflight, build/artifact selection, preview, release planning, deployment, environment promotion, health verification, domain/TLS coordination, rollback and recovery. No provider-specific workflow may silently bypass MAC policy and audit.
5. **No fabricated automation.** When a provider account, credential, plan capability or integration is unavailable, MAC must report the exact blocked prerequisite. Do not mark an operation connected, synchronized, deployed, healthy or rolled back without provider evidence and independent verification.
6. **Production changes are guarded.** Require trusted platform-admin identity, active least-privilege grant, recent MFA, immutable audit, idempotency, maker-checker approval for high-impact changes, and verified pre/postconditions. Destructive infrastructure/database operations need distinct approval and recovery plans.
7. **MAD is observational.** MAD shows configuration versions, provider connectivity, deployment state, health, release provenance, cost/usage where sourced, alerts and failures from server-side projections. MAC remains the privileged control plane.

## Universal environment-variable and secret control

MAC must expose one central environment inventory, with an application/service registry and environment scopes. It must distinguish public build-time values from server-only values and secret references. A variable record must include a stable key, application/service, environment, classification, type/schema, requiredness, validation policy, source/reference, version, change reason, actor, approval, and last synchronization evidence. Secret values are never part of inventory responses.

Required lifecycle:

1. Create a draft configuration version and validate names, types, allowlists, required values, cross-variable constraints and service compatibility.
2. Resolve or create secret references through the approved vault integration; do not accept plaintext secret values in general MAC APIs or persistence.
3. Show a redacted diff, target provider/account/project/environment and impact analysis.
4. Require independent approval and recent MFA for production, credentials, signing keys, database access and other high-impact changes.
5. Apply the exact approved immutable version to the selected service and provider using a scoped server-side adapter.
6. Verify provider acknowledgement and target configuration version; restart/redeploy only when the target requires it.
7. Run health and authenticated acceptance checks; record immutable audit and a redacted result.
8. Support safe rollback to a previously approved version and secret rotation/revocation with dependency-aware rollout.

Synchronisation is provider-neutral. Vercel is one adapter, not the global source of truth. The same canonical MAC configuration version must be projected to each connected target using the target's supported secret/configuration mechanism. If a target cannot store or synchronize a variable securely, preflight must block it or require an explicitly approved alternative.

## Universal hosting and deployment scope

MAC must manage provider connections, target discovery, capabilities, deployment profiles, build pipelines, artifacts, release topology, configuration sync, domains/DNS, certificates, deployment logs/status, health checks, promotion, rollback and recovery. This covers the full ULMS ecosystem: web/PWA, API, AI services, background workers, integration services and supporting infrastructure. A static shared host must not be treated as an API/worker runtime unless the exact plan is proven to support it.

Provider adapters must declare capabilities per account, plan, project, region and target. Do not infer a capability from a provider brand.

| Provider / family | Integration path | Important boundary |
| --- | --- | --- |
| Vercel | Vercel REST API and Git deployments | Deployments, previews, project configuration, domains, environment variables, inspection and promotion/rollback are API-oriented; verify account scopes and project behavior. |
| Namecheap | Namecheap API for registrar/DNS; verified SFTP/FTP/cPanel or host control plane for application files | Namecheap registrar/DNS API is not a universal hosting deployment API. Verify the separately purchased hosting plan and actual publishing interface. |
| Bluehost | Plan-dependent cPanel UAPI/WHM, SSH/SFTP/FTP or supported cloud interface | Do not assume one API across plans; cPanel availability differs. WHM/root actions require a separate high-risk grant. |
| Hostinger | Official hPanel/Hostinger API where available, Git deployment, SSH/SFTP or supported runtime interface | Verify product, plan and API permissions; do not assume all plans expose the same deployment or runtime capability. |
| Generic cPanel host | cPanel UAPI; WHM only under separately approved server-admin scope | Account UAPI and server-wide WHM are distinct capabilities. |
| Generic SSH/SFTP host | Restricted SSH/SFTP account and pinned host key | Publish only to an explicitly configured document root; no implicit root or shell access. |
| Docker/container/cloud host | Provider API, registry and Git-based build integration | Verify OCI/runtime, ports, health checks, secrets, networking, persistent storage and logs. |
| Other provider | Adapter implementing the common contract | Unknown providers begin unsupported/unconfigured until adapter certification and account-level capability evidence exist. |

### Authoritative provider references

- Vercel deployments: https://vercel.com/docs/deployments
- Vercel REST API: https://vercel.com/docs/rest-api
- Vercel environment configuration: https://vercel.com/docs/environment-variables
- Namecheap API introduction: https://www.namecheap.com/support/api/intro/
- Namecheap API methods: https://www.namecheap.com/support/api/methods/
- cPanel UAPI / WHM API: https://api.docs.cpanel.net/
- Bluehost cPanel access and plan differences: https://www.bluehost.com/help/article/cpanel-access
- Bluehost SSH access: https://www.bluehost.com/help/article/ssh-access
- Hostinger API documentation: https://developers.hostinger.com/

## MAC workspaces and responsibilities

1. **Provider connections** — register an account connection, verify ownership and scopes, record provider/account identity, test connectivity, rotate/revoke credentials, and show last successful verification. Credentials are write-only and stored in a server-side secret manager.
2. **Hosting targets** — map provider account → project/site/server → application → environment. Record hosting plan/runtime, region, domain, API reachability, deployment method and capability evidence.
3. **Deployment profiles** — versioned build/runtime configuration for frontend, API, workers and static assets. Include repository, branch/commit, root directory, install/build commands, output directory or container image, runtime, port, health checks and SPA/API routing.
4. **Environment configuration** — centrally govern public configuration and secret references separately. Secret values remain in a vault/provider secret store and never enter browser state, logs, manifests, Git, or API responses. Scope values to development, test, preview, staging and production.
5. **Release orchestration** — create preview deployments, stream status/log references, verify the deployed URL, compare the deployed commit with the requested commit, and preserve release evidence.
6. **Domains and DNS** — inspect and plan records, validate ownership, TLS and propagation, and require a separate approval for production traffic changes. DNS/registrar management is not the same capability as deploying application files.
7. **Rollback and recovery** — rollback only to a known verified release, record the resulting provider operation ID, re-run health checks, and emit an audit event.
8. **Audit and approvals** — immutable actor, grant, MFA step-up, target, requested operation, approval, provider operation ID, result, timestamp and redacted diff. High-impact production actions require independent approval (maker-checker).

## Provider-neutral adapter contract

Implement each adapter behind a shared server-side interface. Suggested contract:

- `discoverCapabilities(connection, target)`
- `verifyConnection(connection)`
- `validateTarget(target, profile)`
- `planDeployment(target, profile, sourceRevision)`
- `deployPreview(plan)`
- `getDeployment(deploymentId)`
- `getDeploymentLogs(deploymentId)`
- `verifyDeployment(deploymentId, checks)`
- `promoteDeployment(deploymentId, approval)`
- `rollbackDeployment(target, verifiedDeploymentId, approval)`
- `manageEnvironmentReferences(target, environment, changeSet, approval)`
- `planDomainChange(target, domainChange)`
- `applyDomainChange(plan, approval)`

Every method returns a normalized result with provider, account reference, target, operation ID, lifecycle state, timestamps, redacted diagnostics and source evidence. Unsupported capabilities return an explicit `UNSUPPORTED` result with a reason; they must never silently fall back to browser automation or a weaker credential.

## Proposed authenticated API surface

All routes are platform-admin-only and enforce server-side grants, platform scope, recent MFA for sensitive operations, idempotency keys, rate limits and audit. Browser clients never receive provider tokens. These are target contracts, not claims that all routes currently exist.

- `GET|POST /platform/mac/environments` and versioned draft/validate/approve/apply/rollback operations.
- `GET|POST /platform/mac/secrets/references` plus rotate/revoke/verify operations.
- `GET /platform/mac/hosting/providers`
- `POST /platform/mac/hosting/connections` and verify/revoke operations.
- `GET|POST /platform/mac/hosting/targets`
- `GET|POST /platform/mac/hosting/profiles`
- `POST /platform/mac/hosting/deployments/plan`
- `POST /platform/mac/hosting/deployments/preview`
- `GET /platform/mac/hosting/deployments/:id`
- `POST /platform/mac/hosting/deployments/:id/verify`
- `POST /platform/mac/hosting/deployments/:id/promote`
- `POST /platform/mac/hosting/deployments/:id/rollback`
- `POST /platform/mac/hosting/environment-changes/plan`
- `POST /platform/mac/hosting/environment-changes/:id/approve`
- `POST /platform/mac/hosting/environment-changes/:id/apply`
- `GET|POST /platform/mac/hosting/domains` and plan/apply operations.

## Deployment safety policy

- Preview is the default target. Never use production databases, production secrets, production domains or production payment credentials in previews.
- New provider projects require an explicit bootstrap plan that identifies whether the provider treats the first deployment as production. Refuse unsafe first-deployment behavior.
- Production promotion, DNS cutover, secret rotation, destructive provider actions and rollback require independent approval and recent MFA.
- Validate repository identity, commit SHA, branch, build provenance, artifact digest, target ownership and policy before deployment.
- Keep provider credentials in a server-side vault; use narrowly scoped, expiring credentials and redact all provider responses.
- Treat provider webhooks as untrusted until signature, timestamp and replay checks pass.
- Never expose provider control-plane credentials to tenant administrators or ordinary institutional users.
- Do not claim a provider is connected or a deployment is live until a real authenticated operation and external verification have succeeded.

## MAD operational visibility

MAD receives read-only projections for provider connection health, target readiness, deployment lifecycle, current release/commit, failed builds, health-check outcomes, domain/TLS status, configuration-sync outcomes, recent rollbacks and provider quota/usage where available. Clearly label unknown or unsupported metrics. MAC remains the only control surface for mutations.

## Acceptance gates

1. Vercel sandbox/test project: connect, discover capabilities, create a protected Preview, verify root and deep link, inspect deployment metadata, and prove no production secrets/data were used.
2. Namecheap test account: verify API access and IP allowlist; manage a test DNS record with approval; publish a static build only through the actual hosting plan's verified SFTP/FTP/cPanel mechanism; verify HTTPS and SPA fallback.
3. Bluehost test target: identify plan type and whether cPanel, UAPI, SSH/SFTP and required Apache modules are available; publish a static test build through the verified mechanism; never assume Bluehost Cloud has cPanel.
4. Hostinger test target: identify product/plan and available API, Git, SSH/SFTP and runtime capabilities; verify one non-production deployment and rollback path using a test site.
5. Cross-provider contract tests: normalized statuses, retries/idempotency, rate limits, timeout handling, webhook verification, credential redaction and unsupported-capability behavior.
6. Security tests: unauthorized user denied, stale session denied, missing MFA denied, same-person approval denied, tenant administrator cannot access platform provider credentials, and production change without independent approval denied.
7. MAD reflects deployment/provider health from server-side projections and remains read-only.
8. Browser acceptance uses a real deployed preview URL and checks root page, deep route, assets, PWA manifest/service worker, API boundary, TLS and console/network errors.

## Current implementation evidence and blockers

The repository contains provider-specific frontend build/deployment configuration, a provider manifest registry that currently permits draft registration, deployment-operation infrastructure, and planning-oriented hosting/environment workspaces. The MAC environment screen explicitly states that its environment-configuration and Vercel synchronization API is pending. The existing provider registry is not an account connection and does not execute deployments. The provider-adapter contract remains an architecture specification. Therefore MAC-wide environment management, all-provider hosting orchestration and universal deployment execution are **not yet operational**. The next implementation must deliver persistent versioned MAC configuration and secret-reference APIs first, then account connection/verified capability discovery, then real adapter execution and release verification. Existing partial workflows must be connected end-to-end rather than duplicated.
