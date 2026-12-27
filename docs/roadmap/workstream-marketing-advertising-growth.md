# ULMS Marketing & Advertising Growth Workstream

**Status:** Proposed execution workstream; architecture approved for planning, implementation not yet started or accepted.  
**Parent architecture:** [ULMS Marketing, Advertising & Growth Architecture](../marketing/ULMS-MARKETING-ADVERTISING-GROWTH-ARCHITECTURE.md)  
**Provider-specific plan:** [ULMS ChatGPT Ads Integration Strategy](../marketing/ULMS-CHATGPT-ADS-INTEGRATION-STRATEGY.md)

## Purpose

Deliver two distinct capabilities on shared provider-neutral foundations:

- **ULMS external promotion:** promote ULMS and its approved initiatives through third-party channels, including ChatGPT Ads when legally eligible and technically accessible.
- **Institutional marketing capability:** give authorized university tenants campaign planning, creative governance, channel management, public landing pages, voluntary lead handling and analytics.

Do not embed advertising in protected academic workflows or use student/applicant/staff records for advertising.

## Dependencies and reuse

- IAM, tenant context, RBAC/ABAC and audit.
- MongoDB tenant-scoped persistence, versioned migrations and transactional outbox.
- Secure worker/credential infrastructure and provider capability registry.
- COM-001 announcements, COM-002 audience policy and COM-004 templates where suitable.
- ANA-001–ANA-004 governed analytics/reporting capabilities where suitable.
- INT/DEV provider adapters, credentials, quotas and webhook foundations.
- MAC policy/configuration and MAD operational visibility.
- WordPress University Gateway for public content only.

Existing module references are dependencies/reuse candidates, not evidence that a complete marketing product exists. Do not alter the canonical 91-module count until a reviewed atomic catalogue revision is approved.

## Delivery increments

### MKT foundation — architecture and governance
- Establish marketing domain ownership and tenant/ULMS-platform scope.
- Define campaign, approval, channel-account, asset, landing-page, UTM, lead, consent and metric contracts.
- Define granular permissions and maker-checker rules.
- Complete data classification, threat model and privacy assessment.
- Define tenant-specific retention, deletion, audit and export rules.

**Acceptance:** reviewed contracts and policy matrix; no sensitive academic-data path into advertising; dependencies and module-catalogue impact documented.

### Campaign operations
- Implement tenant-scoped campaign drafts and lifecycle.
- Implement creative asset metadata, versioning and approval.
- Implement landing-page registry and deterministic UTM builder.
- Implement approval snapshots, invalidation on material changes and immutable audit/outbox records.
- Build responsive campaign workspace with honest API-pending states until endpoints exist.

**Acceptance:** service/API/UI contract tests, tenant-negative tests, role/permission tests, concurrency/idempotency tests and audit verification.

### Lead management and attribution
- Implement public enquiry intake for partnership, demo and voluntary early-access forms.
- Add anti-abuse controls, consent capture, source attribution, assignment and follow-up status.
- Keep this pipeline separate from admissions and student records.
- Add retention, withdrawal, export and deletion workflows.

**Acceptance:** consent/withdrawal and retention tests, tenant isolation, field minimization, spam/abuse tests and no sensitive-data propagation.

### Analytics and budget governance
- Implement campaign metric definitions, provider provenance, bounded time windows, freshness and tenant visibility.
- Implement planned/approved budget envelopes and spend reconciliation.
- Reuse governed analytics foundations; do not create unrestricted cross-tenant reporting.

**Acceptance:** currency-safe aggregation, bounded query tests, freshness and minimum cohort safeguards, budget-limit and approval tests.

### Channel registry and read-only connectors
- Implement provider registry, capability discovery, secure secret references and connection health.
- Add read-only account/campaign/ad/report synchronization first.
- Use mocked provider contracts until real credentials and access are legitimately available.
- Start with OpenAI ChatGPT Ads as an optional adapter only after eligibility/API access is confirmed; later add other providers.

**Acceptance:** provider contract tests, retry/rate-limit handling, tenant-account binding, secret redaction, provenance and read-back tests.

### Approved writes and conversion measurement
- Add draft/paused campaign creation and creative sync only when provider supports safe states.
- Require explicit approval for all writes that publish, spend, change budgets/audiences or activate.
- Add public-page-only pixel/CAPI integration after privacy/consent review.
- Verify event IDs, deduplication, opt-out, data minimization and attribution.

**Acceptance:** approval evidence, least privilege, idempotency, audit, read-back, consent, leakage and rollback tests.

### Multi-institution rollout
- Add institution onboarding, account ownership validation, per-tenant entitlements and support operations.
- Enforce account/billing separation and tenant-level quotas.
- Add governed de-identified aggregate insights only where permitted.

**Acceptance:** end-to-end cross-tenant negative tests, account ownership and billing separation, operational runbooks and authorized staging acceptance.

## Release gates

- No production deployment or public WordPress publication is implied by this roadmap.
- No live advertising account, campaign, pixel or budget is created by architecture work.
- No paid spend, campaign activation, budget increase, audience upload or external publication without explicit authorized approval.
- ChatGPT Ads account eligibility and API access are external prerequisites; Uganda is not on the current self-service availability list.
- Production acceptance requires actual staging deployment, integrations and end-to-end workflows to pass; mocked tests alone do not establish activation.
