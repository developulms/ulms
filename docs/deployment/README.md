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
- Hostname and port are manual workflow inputs; they are not secrets.\n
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
