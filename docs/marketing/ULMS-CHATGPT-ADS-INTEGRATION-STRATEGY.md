# ULMS ChatGPT Ads Integration Strategy

**Status:** Research-backed architecture proposal; no advertising account, campaign, pixel, or spend has been created.  
**Date:** 26 December 2026  
**Product:** University Learning Management System (ULMS) — One Connected University Ecosystem

## 1. Executive decision

Add **ChatGPT Ads** as an external acquisition and institutional-partnership channel in the ULMS Marketing, Growth and Institutional Partnerships capability.

Do not embed third-party ads into the ULMS academic application, student portal, lecturer portal, admissions workflow, or WordPress University Gateway. ULMS is the advertiser; ChatGPT Ads is a paid distribution channel that sends interested audiences to approved ULMS public landing pages.

The integration should have three separable layers:

1. **Campaign operations:** OpenAI Ads Manager for account ownership, billing, campaign review, creative approval, targeting, and human-authorized activation.
2. **ULMS marketing operations:** a provider-neutral Marketing & Growth workspace for campaign plans, approved brand assets, landing-page registry, UTM governance, lead-source attribution, and read-only reporting imports.
3. **Measurement:** UTM-based analytics first; OpenAI Pixel and/or Conversions API only after account eligibility, privacy review, consent design, and supported deployment are confirmed.

This capability complements—not replaces—ULMS's broader pre-launch channel strategy: LinkedIn, Facebook, Instagram, X, TikTok, Telegram, WhatsApp, the public portal, and GitHub as technical source of truth.

## 2. Current eligibility and access constraint

OpenAI's current Ads Manager country-availability page says the legal entity that advertises and is billed must be based in a listed country. The current self-service list includes Kenya, Nigeria, and South Africa; Uganda is not listed. Therefore:

- Do not assume a Uganda-based legal entity can open a self-service Ads Manager account today.
- The signup flow may collect interest and notify an applicant when access becomes available; OpenAI also provides a sales-support contact route for larger advertisers.
- OpenAI describes partner access for certain markets. Contact OpenAI or an authorized partner to ask whether a legitimate route is available for the actual ULMS legal entity.
- Do not use another country's address, bank details, company, or account as a workaround. A foreign entity is relevant only if ULMS genuinely has a properly established, authorized entity there and that entity is the advertiser and billed party under applicable law and OpenAI's terms.
- Recheck the official country list immediately before onboarding; availability can change.

Official reference: https://help.openai.com/en/articles/20001245-ads-manager-availability-by-country

## 3. Product and technical capabilities

### 3.1 Ads Manager

OpenAI Ads Manager supports campaign creation and management, creative review, reporting, billing and account access. Its ChatGPT Ads Manager plugin can draft and preview creative from a public website or brief, inspect campaign performance, and make supported changes after showing the proposed change for confirmation.

Use Ads Manager as the authoritative control plane for account setup, billing, legal identity, approvals, budgets and campaign activation. A preview or saved draft is not an active campaign.

References:
- https://help.openai.com/en/articles/20001558-using-the-ads-manager-plugin-in-chatgpt-and-codex
- https://help.openai.com/en/articles/20001207-chatgpt-ads-overview-for-advertisers

### 3.2 Advertiser API

OpenAI documents an Advertiser API at `https://api.ads.openai.com/v1` for managing ad accounts, campaigns, ad groups, ads, product feeds, conversions and reporting. An account-scoped bearer key is required and must remain server-side. Never place it in browser JavaScript, WordPress options exposed to public users, source control, mobile/PWA bundles, logs, or client-side configuration.

A future ULMS adapter may support:
- account identity/status/currency/time-zone read-back;
- campaign, ad-group and ad inventory read-only synchronization;
- campaign and creative draft preparation;
- reporting and audit-log ingestion;
- conversion-source health checks.

Any write-capable integration must use explicit account scoping, least privilege, idempotency keys where supported, audit logs, read-back verification, and a separate human approval gate for uploads, campaign writes, budget changes, and activation. Do not autonomously spend money or activate campaigns.

References:
- https://developers.openai.com/ads/api-overview
- https://developers.openai.com/ads/reference/overview

### 3.3 API partner access

The API Partner Setup guide describes partner workflows for client ad accounts and requires a client account API key, access to the client's website/brand assets, and a server-side secret manager. It also documents account-level feature prerequisites. ULMS should not describe itself as an OpenAI API partner or assume partner entitlements unless OpenAI has granted them.

Reference: https://developers.openai.com/ads/api-partner-setup

### 3.4 Sponsored Business Agent

Eligible advertisers may create a Sponsored Business Agent in Ads Manager/Business Hub and attach it to an eligible campaign. It can answer questions about the advertiser's business and direct people to its website. Publishing the agent alone does not start ad delivery.

Important limitation: OpenAI's current documentation says external agents and custom plugins cannot be brought into Sponsored Business Agent; the agent is configured in the supported Ads Manager/Business Hub builder. Therefore the ULMS application assistant or a custom ULMS plugin cannot simply be embedded as that sponsored agent. If ULMS obtains access, prepare a separate, carefully governed ULMS Business Agent from approved public information, FAQs and guidance, and link it to authoritative ULMS public pages.

Do not include private institutional information, applicant/student records, credentials, payment details or confidential plans in Business Info or Guidelines. Test answers and links before publication.

Reference: https://help.openai.com/en/articles/20001651-setting-up-a-business-agent-in-ads-manager

## 4. ULMS campaign strategy

Use separate campaigns and landing pages for distinct audiences and outcomes. Do not mix the long-term campus vision with the software product funnel unless a campaign explicitly tests that positioning.

| Funnel | Audience | Destination | Primary measured action |
|---|---|---|---|
| Product awareness | University leaders, IT directors, registrars, academic administrators, educators | Public ULMS overview | Qualified product-page visit |
| Institutional partnerships | University owners, governing bodies, decision-makers, potential implementation partners | Institutional partnership page | Partnership enquiry |
| Early adopters and testers | Lecturers, students, administrators and technical evaluators | Clearly labelled pre-launch/testing page | Voluntary tester registration |
| Developer ecosystem | Developers, integration partners and technical contributors | GitHub project and technical documentation | Documentation visit or contributor enquiry |
| Independent University Campus Project | Philanthropic, academic and strategic partners | Separate campus vision page | Strategic partnership enquiry |

Suggested message themes:
- One Connected University Ecosystem.
- Connected academic, administrative and digital services.
- Institutional ownership, tenant isolation and multi-provider deployment.
- A university technology ecosystem designed to grow with institutions.

All claims must match implemented and verified capability. Do not advertise ULMS as production-ready, fully deployed, certified, or institutionally adopted unless that status has been evidenced.

## 5. Landing pages and WordPress integration

The WordPress University Gateway is the public presentation and content layer, not the advertising account control plane.

Create dedicated, mobile-first public pages with:
- clear ULMS identity and product explanation;
- separate calls to action for institutional demos, partnership enquiries, and early-access interest;
- truthful product status and roadmap language;
- accessible contact and privacy notices;
- stable canonical URLs and UTM-compatible links.

The current WordPress.com Free portal cannot install third-party plugins. Do not assume it can host an OpenAI Pixel through a custom plugin. Options are:
1. use tagged landing-page URLs and existing analytics initially;
2. use a self-hosted/plugin-enabled WordPress deployment when available;
3. implement a server-side Conversions API adapter in the ULMS backend after account and privacy gates pass.

Do not add advertising placements or third-party ad scripts to authenticated student, lecturer, applicant, finance, or administrative interfaces.

## 6. Conversion measurement and privacy boundaries

OpenAI documents conversion measurement using the OpenAI Pixel, Conversions API, or both. The click reference `oppref` can support attribution; shared event IDs should be used when the same conversion is sent through both methods so events can be deduplicated.

Potential low-risk public marketing events:
- `page_view` on public campaign landing pages;
- `lead_created` for a voluntary public partnership/contact form;
- `registration_completed` for a public pre-launch interest registration, if supported and consented.

Before any pixel or server-side event deployment:
- conduct a privacy and data-protection review for applicable jurisdictions;
- provide transparent notice and obtain consent where required;
- minimize event fields and retention;
- ensure opt-out and deletion processes are respected;
- prevent sensitive form fields and free-text contents from being transmitted;
- do not send student, applicant, lecturer, staff, financial, academic performance, identity, health, disability, or other sensitive records to ad platforms;
- do not upload institutional contact lists or build custom audiences from student/applicant records;
- do not place pixels on authenticated portals, application forms, payment pages, results pages, or account dashboards;
- keep conversion API credentials in a server-side secret manager and redact them from logs.

Because OpenAI's pixel documentation describes automatic advanced matching behavior, a pixel must not be installed indiscriminately across the whole WordPress site. Scope it to approved public marketing pages and review the actual behavior and settings before launch.

References:
- https://help.openai.com/en/articles/20001409-measuring-conversions-for-chatgpt-ads
- https://developers.openai.com/ads/api-partner-setup

## 7. Proposed ULMS architecture

```text
ULMS Marketing & Growth Workspace
  |
  +-- Brand / campaign briefs / approval records
  +-- Public landing-page registry and UTM builder
  +-- Lead source and campaign attribution
  +-- Read-only campaign reporting
  |
  +-- OpenAI Ads adapter (optional, gated)
  |     +-- Ads API account and campaign read
  |     +-- Draft and preview operations
  |     +-- Explicitly approved write operations only
  |     +-- Reporting and audit-log synchronization
  |
  +-- Other channel adapters (future)
  |
ULMS Public WordPress Portal / Public Website
  +-- Product overview and institutional pages
  +-- Public partnership and early-access forms
  +-- Consent-aware measurement only on approved pages
  |
ULMS Core
  +-- Lead capture and consent records
  +-- CRM / partnership pipeline
  +-- Server-side event outbox (minimized event payloads)
  +-- Secret manager and audit trail
  |
ChatGPT Ads platform (external)
  +-- Ads Manager account and billing
  +-- Campaigns / ad groups / creative
  +-- Sponsored Business Agent (only if eligible)
  +-- Reporting and conversion measurement
```

The OpenAI adapter should be a provider integration under the marketing capability, not a dependency of the academic core, WordPress plugin, or MAC deployment control plane. If API credentials or account access are unavailable, the rest of the marketing workspace remains useful.

## 8. Delivery roadmap and acceptance gates

### Phase 0 — eligibility and preparation
- Verify the actual advertiser legal entity and country eligibility.
- Use OpenAI's official signup/sales route to register interest or request guidance where necessary.
- Prepare public landing pages, brand assets, privacy disclosures and campaign briefs.
- No ad spend, account representation, or campaign activation.

### Phase 1 — organic and manual measurement
- Launch approved public campaign landing pages.
- Use consistent UTM conventions.
- Capture consented enquiries into the ULMS marketing/partnership pipeline.
- Establish baseline analytics without transmitting sensitive data.

### Phase 2 — Ads Manager operations
- Only after a legitimately eligible account is approved: configure account branding and access.
- Draft and review awareness, partnership and early-access campaigns.
- Confirm currency, timezone, audience eligibility, destination URLs, budget and billing.
- Keep campaign resources paused until the authorized account owner approves activation.

### Phase 3 — conversion measurement
- Complete privacy assessment and consent design.
- Create and validate a conversion source.
- Instrument only approved public marketing pages or send minimized server-side events.
- Verify test events, attribution, deduplication and reporting before optimization.

### Phase 4 — ULMS API adapter
- Implement read-only account/campaign/reporting sync first.
- Store credentials only in an approved server-side secret manager.
- Add audit logging, idempotency, rate-limit handling, retries, redaction and account-scope checks.
- Add write operations only behind explicit approval and read-back verification.
- Test with mocked API fixtures until legitimate account credentials and API access exist.

### Phase 5 — Sponsored Business Agent (optional)
- Only if account eligibility and feature access are granted.
- Draft Business Info and Guidelines from public, verified ULMS materials.
- Test common questions, unknown answers, escalation and links.
- Publish and attach only to an explicitly approved eligible campaign.

Acceptance is not "integration complete" until the relevant API, privacy, consent, reporting and operational tests pass. No account, pixel, campaign, spend, or live agent should be represented as configured before it actually is.

## 9. Security and operational requirements

- No API keys in Git, browser code, WordPress front-end settings, app bundles or logs.
- Server-side secret manager; rotate and revoke credentials.
- Separate read-only reporting permissions from campaign-write permissions where the platform supports it.
- Tenant and ad-account scope must be explicit; never mix client accounts.
- Use idempotency on supported create operations and read resources back after writes.
- Human approval for all paid spend, budget changes, creative uploads, audience changes, campaign activation, and external publication.
- Keep audit records of who approved each write and what changed.
- Respect OpenAI Ads policies, platform review and applicable privacy/advertising law.
- Fail closed if account eligibility, permission, consent or data-source status is unknown.

## 10. Immediate recommendation

Adopt ChatGPT Ads in the ULMS marketing strategy now as a **planned channel**, while treating account activation as blocked pending legitimate advertiser-country eligibility and OpenAI account access.

The first technical work should be channel-neutral: campaign landing pages, UTM governance, lead-source attribution and privacy-safe event architecture. This delivers value even if ChatGPT Ads self-service is not yet available to the Uganda-based legal entity.

Do not make the ULMS WordPress plugin dependent on ChatGPT Ads. Keep the plugin focused on university publishing and secure ULMS connectivity; integrate advertising measurement only as an optional, consent-aware marketing extension on public pages.


## Relationship to the ULMS marketing capability

This provider-specific plan is one connector strategy within the broader [ULMS Marketing, Advertising & Growth Architecture](ULMS-MARKETING-ADVERTISING-GROWTH-ARCHITECTURE.md). That architecture defines both external promotion of ULMS and the separate multi-tenant campaign-management capability offered inside ULMS. The shared provider-neutral roadmap is [workstream-marketing-advertising-growth.md](../roadmap/workstream-marketing-advertising-growth.md). ChatGPT Ads remains optional and gated by advertiser-country eligibility, account/API access, privacy review and explicit human approval; it is not a dependency of the institutional campaign workspace.
