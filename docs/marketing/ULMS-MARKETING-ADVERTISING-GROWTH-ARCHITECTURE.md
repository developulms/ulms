# ULMS Marketing, Advertising & Growth Architecture

**Status:** Approved direction for architecture and roadmap planning; implementation not yet delivered or accepted.  
**Date:** 26 December 2026  
**Product:** University Learning Management System (ULMS) — One Connected University Ecosystem

## 1. Decision and scope

ULMS will support two distinct but interoperable capabilities:

1. **External promotion of ULMS:** ULMS uses third-party advertising platforms, including ChatGPT Ads where legitimately available, to reach universities, institutional leaders, educators, developers and partners.
2. **Advertising and campaign-management capabilities inside ULMS:** ULMS provides authorized institutional tenants with tools to plan, govern, coordinate, measure and report their own marketing campaigns across connected channels.

These capabilities share provider-neutral foundations but have separate ownership, account boundaries, approval flows and reporting. The OpenAI Ads connector is optional and must never become a dependency of the academic core, WordPress University Gateway, MAC deployment orchestration or tenant operation.

This is a marketing, communications and institutional-growth capability. It is not permission to inject commercial advertisements into student, lecturer, applicant, finance, examination, results or other protected academic workflows.

## 2. Product boundaries

### 2.1 ULMS-owned growth operations

The ULMS platform owner may manage campaigns promoting:
- the ULMS platform and its public product capabilities;
- institutional partnerships and implementation opportunities;
- pre-launch awareness, voluntary testers and developer participation;
- approved events, public announcements and ecosystem initiatives;
- the ULMS Independent University Campus Project through a separately governed campaign and landing-page funnel.

The ULMS-owned growth workspace uses ULMS-controlled brand assets, landing pages, lead routing and reporting. External ad accounts remain owned and billed by the actual authorized advertiser.

### 2.2 Institutional marketing operations

An authorized university tenant may manage campaigns for its own:
- academic programmes and admissions information;
- public events, conferences and open days;
- continuing education and professional development;
- research, community engagement and institutional announcements;
- partnership and fundraising communications where legally authorized.

Tenant campaigns must be segregated by tenant, legal advertiser, ad account, budget, brand assets, audiences, leads, consent records and analytics. A tenant must not see or control another tenant's campaign or leads.

### 2.3 Explicit non-goals

- No third-party ad placements in protected academic workflows.
- No sale or sharing of student/applicant/staff records for advertising.
- No targeting based on grades, disability, health, financial hardship, identity documents or other sensitive records.
- No automatic campaign activation, spend, budget increase, audience upload or external publication.
- No assumption that a connected platform's API or feature is available merely because a connector has been designed.
- No claim that a campaign, integration, conversion pixel or account is live until independently verified.

## 3. Capability map

| Capability | Responsibilities | Initial delivery boundary |
|---|---|---|
| Campaign workspace | Briefs, objectives, schedules, status, owners and campaign grouping | Internal ULMS records only |
| Brand and creative library | Approved logos, images, videos, copy, templates, usage rights and version history | Metadata and controlled asset references |
| Channel registry | Provider catalogue, capabilities, account links, health and feature flags | Provider-neutral; no secrets in tenant-readable records |
| Landing-page registry | Canonical public URLs, audience purpose, page owner, status and privacy classification | Public pages only |
| UTM/link governance | Canonical source, medium, campaign, content and term values; safe URL generation | Deterministic builder and validation |
| Audience policy | Explicit, lawful audience definitions and channel constraints | No student-record-derived advertising audiences |
| Approval workflow | Creative, destination, audience, budget, platform write and activation approvals | Maker-checker and immutable audit evidence |
| Lead and enquiry pipeline | Voluntary enquiries, source attribution, assignment, status and follow-up | Separate from student admissions and academic records |
| Analytics and reporting | Reach, clicks, spend, leads, conversions, attribution and data freshness | Imported/aggregated provider data with provenance |
| Budget controls | Planned/approved limits, currency, period, owner and reconciliation | ULMS records are not a payment processor |
| Provider adapters | Account, campaign, ad group, creative and reporting operations | Read-only first; writes explicitly gated |
| Measurement gateway | Consent-aware, minimized public marketing events | Disabled until privacy and consent gates pass |

## 4. Architecture and service boundaries

    ULMS Marketing & Advertising Workspace
      - Campaign planning and approval
      - Brand / creative asset registry
      - Public landing-page registry
      - UTM and attribution
      - Voluntary lead / partnership enquiry pipeline
      - Budget controls and audit history
      - Analytics and reporting
      - Provider-neutral channel registry
          - OpenAI ChatGPT Ads adapter (optional)
          - Google / YouTube adapter (future)
          - Meta adapter (future)
          - LinkedIn adapter (future)
          - TikTok / X / other adapters (future)
    ULMS Core Foundations
      - Tenant context, IAM, RBAC / ABAC
      - MongoDB tenant-scoped persistence
      - Transactional outbox and durable workers
      - Secret manager / credential broker
      - Audit trail, observability and policy enforcement
    Public Web / WordPress University Gateway
      - Public ULMS and institutional campaign pages
      - Public contact / partnership / early-access forms
      - Consent-aware public measurement (optional)

### 4.1 Reuse existing platform capabilities

Reuse existing foundations rather than duplicating them:
- IAM and tenant-context boundaries for tenant and user authorization.
- MAC for platform-level provider configuration, policy, credential references, feature flags and privileged approvals.
- MAD for operational health, connector freshness, delivery failures and aggregate service metrics.
- COM-001 for governed announcement publishing where appropriate.
- COM-002 for communication audience policy where appropriate, without repurposing it to authorize advertising-data exports.
- COM-004 for approved communication templates where appropriate.
- ANA-001 through ANA-004 for governed reporting, metric definitions, exports and discovery where their contracts fit.
- INT and DEV foundations for provider adapters, API credentials, quotas, webhooks and durable event delivery.
- Existing tenant-scoped persistence, migrations, transactional outbox, worker security and audit infrastructure.

These are reuse relationships, not claims that the referenced modules already provide a complete marketing solution. Their documented acceptance gaps remain.

### 4.2 Proposed domain ownership

A future implementation may introduce a dedicated Marketing & Advertising domain/service within the existing NestJS modular architecture. It should own campaign records, approval records, channel-account associations, landing-page registry, UTM definitions, lead attribution and marketing-specific reporting projections.

Provider adapters should be isolated behind typed contracts. A provider outage, revoked API key or unavailable country must not prevent local campaign planning, public-page management or lead capture.

### 4.3 Proposed API surface (design only)

Potential versioned endpoints, subject to existing route conventions and API review:

- **/api/v1/marketing/campaigns**
- **/api/v1/marketing/campaigns/{campaignId}/approvals**
- **/api/v1/marketing/creative-assets**
- **/api/v1/marketing/channels**
- **/api/v1/marketing/channel-accounts**
- **/api/v1/marketing/landing-pages**
- **/api/v1/marketing/links**
- **/api/v1/marketing/leads**
- **/api/v1/marketing/reports**
- **/api/v1/marketing/budgets**

These are proposed contracts, not existing or deployed routes. All writes require authenticated tenant context, authorization, strict request validation, idempotency where applicable, optimistic concurrency, transactional audit/outbox evidence and bounded pagination.

## 5. Data ownership and tenant model

Every tenant-owned marketing record must carry a trusted tenant identifier derived from the authenticated server-side context, never from an untrusted body field.

Proposed record families:
- **MarketingCampaign:** tenant/owner, objective, campaign type, schedule, lifecycle status, destination and policy version.
- **CampaignApproval:** immutable approver, approval scope, decision, reason, approved snapshot hash and timestamp.
- **CreativeAsset:** tenant/brand ownership, media reference, checksum, rights/expiry, review state and version.
- **ChannelAccount:** tenant, provider, external account identifier, legal advertiser identity, currency, timezone, granted capabilities and secret reference.
- **CampaignChannelBinding:** campaign, provider account, external resource identifiers, sync state and last successful read-back.
- **LandingPage:** canonical URL, page owner, public/private classification, consent posture and review status.
- **CampaignLink:** normalized UTM values, destination, campaign binding and creation provenance.
- **MarketingLead:** voluntary enquiry data, source attribution, consent evidence, assigned team, retention deadline and lifecycle.
- **MarketingEvent:** minimized event type, source, event ID, occurrence time and consent/policy reference.
- **CampaignMetricSnapshot:** provider, external account/campaign reference, metric window, values, currency, source timestamp and import provenance.
- **BudgetEnvelope:** currency, period, approved ceiling, approver, current committed/observed spend and reconciliation status.

External provider secrets must be stored only in a server-side secret manager or credential broker. ULMS database records store opaque secret references and metadata, never raw bearer keys. Secret values must never be returned by APIs, included in logs, copied into WordPress settings, or shipped in frontend/PWA bundles.

## 6. Campaign lifecycle and human control

Recommended lifecycle:

**DRAFT → IN_REVIEW → APPROVED → READY_TO_SYNC → SYNCED_PAUSED → ACTIVE → PAUSED / COMPLETED / ARCHIVED**

- A campaign brief can be created without a provider account.
- Approval is scoped to a precise campaign, creative version, destination, audience definition, account, budget and requested action.
- Any material change invalidates affected approval evidence and returns the campaign to review.
- Provider creation should default to paused/draft resources where supported.
- Before activation, ULMS must re-read the provider resource and compare the approved snapshot, destination, audience, schedule and budget.
- Activation, spend, budget changes, audience uploads, creative publication and external publication require explicit authorized human approval.
- Record actor, tenant, role, timestamp, decision, before/after values, provider request identifiers and read-back evidence.
- If a provider lacks a safe paused/draft operation or cannot support required checks, the connector must fail closed for write operations.

## 7. Security, privacy and institutional governance

### 7.1 Prohibited advertising data

Do not export or use student, applicant, lecturer, staff or academic-system records for advertising audiences or conversion matching. This includes grades, academic performance, enrolment status, financial balances, payment history, identity documents, health/disability data, protected characteristics and confidential institutional records.

Marketing leads must be voluntarily submitted through a clearly described public form and must not be silently converted into student, applicant or CRM records without a separate lawful basis and user-facing notice.

### 7.2 Measurement

Start with UTM-tagged public URLs and first-party aggregate analytics. Add pixels or server-side conversion APIs only after:
- documented privacy impact and jurisdictional review;
- clear notice and consent where required;
- data minimization, retention and deletion controls;
- strict allowlists of public pages and event fields;
- test-mode validation and provider-specific deduplication;
- proof that sensitive form fields and free text cannot leak.

Do not instrument authenticated portals, admissions applications, payment pages, results, finance or account dashboards. Treat provider automatic matching behavior as a material privacy risk requiring explicit review.

### 7.3 Authorization and tenant isolation

Use distinct permissions for campaign read, campaign create/edit, creative review, audience definition, budget propose, budget approve, provider connect, provider read, provider write, activation approve, lead access and reporting export. Require separation of duties for high-impact approvals. Platform operators must not casually inherit tenant lead visibility.

### 7.4 Retention and audit

Define tenant-configurable retention periods for leads and attribution data, deletion/withdrawal workflows, export controls, and immutable audit evidence for consent changes, approvals, connector operations and provider writes. Aggregate cross-tenant analytics only through explicitly governed, de-identified measures with minimum cohort protections.

## 8. External platform strategy: ChatGPT Ads

ChatGPT Ads is an optional channel connector and an external distribution platform:
- OpenAI Ads Manager remains authoritative for advertiser account ownership, legal identity, billing, review and campaign activation.
- ULMS may maintain local campaign briefs, approved creative, destinations, UTM links and imported reporting.
- Implement read-only account/campaign/reporting sync before any write capability.
- Keep API credentials server-side and scoped to the actual advertiser account.
- Add write operations only after API entitlements, account eligibility, privacy review, explicit approval, idempotency, audit and read-back tests.
- Do not describe ULMS as an OpenAI API partner unless OpenAI has formally granted that status.
- Sponsored Business Agent is an OpenAI-hosted feature configured through its supported builder; it does not accept an arbitrary external ULMS agent or plugin.

**Uganda eligibility gate:** OpenAI's current self-service country list does not include Uganda. The legal entity that advertises and is billed must be based in a supported country. Do not use another country's details as a workaround. Recheck official availability and contact OpenAI sales/authorized partners for a legitimate route before onboarding.

References:
- https://help.openai.com/en/articles/20001245-ads-manager-availability-by-country
- https://developers.openai.com/ads/api-overview
- https://developers.openai.com/ads/reference/overview
- https://developers.openai.com/ads/api-partner-setup
- https://help.openai.com/en/articles/20001409-measuring-conversions-for-chatgpt-ads

See [ULMS ChatGPT Ads Integration Strategy](ULMS-CHATGPT-ADS-INTEGRATION-STRATEGY.md) for provider-specific implementation and eligibility details.

## 9. WordPress and public-web integration

The WordPress University Gateway remains a public publishing and secure ULMS connectivity product, not an ad-account control plane.

- Add public marketing/partnership landing pages as ordinary published content or approved blocks.
- Use canonical URLs and UTM-compatible links.
- Public contact forms may send minimized voluntary enquiries to a dedicated marketing intake API after abuse protection and consent design.
- Do not add third-party ad scripts to authenticated WordPress portal pages or academic workflows.
- The current WordPress.com Free portal cannot install third-party plugins; do not assume custom pixel installation is possible.
- Do not make the standalone WordPress plugin or University Gateway depend on ChatGPT Ads.

## 10. Phased implementation and acceptance gates

| Phase | Scope | Exit criteria |
|---|---|---|
| 0 — Architecture and governance | Domain boundaries, data classification, permissions, tenant model, threat/privacy assessment, module catalogue reconciliation | Architecture reviewed; no overlap with academic/communications modules; risk and acceptance registers approved |
| 1 — Provider-neutral foundation | Campaign, asset, landing-page, UTM, approval and audit contracts; migrations and API schemas | Strict validation, tenant isolation, idempotency/concurrency and audit/outbox tests pass |
| 2 — Local campaign operations | Campaign workspace, creative review, landing-page registry, UTM builder, lifecycle and approval UI | Complete local draft/review/approve lifecycle with role and tenant negative tests |
| 3 — Lead and attribution | Public enquiry intake, consent records, lead pipeline, source attribution and retention | Voluntary lead capture, abuse controls, consent/withdrawal, tenant isolation and deletion tests pass |
| 4 — Reporting foundation | First-party aggregate analytics, metric definitions, import provenance and dashboards | Bounded queries, tenant visibility, freshness and minimum cohort rules pass |
| 5 — Read-only connectors | Channel registry, secure account references, provider capability discovery, account/campaign/reporting sync | Mocked contract tests and provider read-back, retry, rate-limit and secret-redaction tests pass |
| 6 — Approved provider writes | Draft resource creation, creative sync, budget checks and paused-state verification | Explicit approval, least privilege, idempotency, audit and read-back tests pass; activation remains separately gated |
| 7 — Consent-aware conversion measurement | Public-page allowlist, pixel/CAPI adapters and event deduplication | Privacy review, consent enforcement, payload minimization, event tests and leakage tests pass |
| 8 — Multi-institution service | Tenant onboarding, tenant-owned accounts, subscription/entitlement policy and aggregate reporting | Cross-tenant security, account ownership, billing separation and operational acceptance pass |

No phase is considered complete merely because code or documentation exists. Production and external publication require their own authorized release gates.

## 11. Initial delivery sequence

1. Finalize the domain contract, permissions, tenant ownership and data classification.
2. Reconcile existing COM, ANA, INT, DEV, IAM and MAC/MAD capabilities to avoid duplication.
3. Implement provider-neutral campaign and approval records, landing-page registry and UTM builder.
4. Add voluntary lead intake and a separate institutional-partnership pipeline.
5. Deliver local campaign operations and reporting before connecting paid channels.
6. Implement ChatGPT Ads as a read-only optional adapter only after actual account/API access exists.
7. Add write and conversion capabilities only after the required human, legal, privacy and security gates.

## 12. Status and completion honesty

This document establishes architecture and delivery scope only. It does not assert that campaign services, APIs, screens, database migrations, integrations, account connections, pixels, live campaigns or production workflows currently exist. The canonical 91-module register is not silently changed by this proposal. Any new atomic modules and catalogue count changes must be introduced through a separate reviewed catalogue revision with dependencies, owners, acceptance criteria and status evidence.
