# ULMS global ecosystem research addendum — 2026-12-21

This addendum extends the live ecosystem recheck with current primary-source developments observed on 21 December 2026. It is an architecture and roadmap input, not a claim that ULMS conforms to any standard.

## 1. 1EdTech: higher-education interoperability and 2027 LTI migration

The 1EdTech standards portal currently identifies Edu-API as the higher-education enterprise-data standard for exchanging organizations, courses, enrollments and outcomes across SIS, LMS and campus applications. Its portal lists Edu-API v1.0 as Final, with a Candidate Final best-practices guide and a Candidate Final Gradebook Service. The same standards ecosystem covers LTI, OneRoster, CLR, Open Badges, CASE, Common Cartridge, QTI and Caliper.

A 1EdTech 2026 year-end update says major platform providers announced plans to phase out older integrations and move to LTI 1.3 during 2027. It also describes ongoing work on trusted portable learning context for AI tools, and CASE Global Ecosystem activity.

**ULMS consequences**
- Prioritize Edu-API v1.0 as the institutional data exchange boundary. Map ULMS tenant, organization, person, course, section, enrollment and outcome resources to the standard without surrendering ULMS's canonical internal domain model.
- Plan LTI 1.3 / LTI Advantage support as a security migration, not merely a launch URL feature: OIDC login initiation, signed JWT validation, key rotation, deployment/client registration, role/context claims, deep-linking and grade service permissions.
- Add a legacy-LTI inventory and migration playbook to integration governance for institutions migrating in 2027.
- Treat QTI as assessment item/test interchange, Caliper as event vocabulary, CASE as competency/learning-outcome exchange, CLR/Open Badges as portable achievements, and Common Cartridge as content package interchange.
- AI integrations must receive only institution-authorized, purpose-limited learning context. Context release needs tenant/user authorization, purpose and scope, data minimisation, auditability and revocation.
- Do not claim 1EdTech conformance or certification until ULMS implements the required profile and passes the relevant certification process.

Sources:
- https://www.1edtech.org/standards/edu-api
- https://standards.1edtech.org/edu-api/
- https://www.1edtech.org/specifications
- https://www.1edtech.org/standards/lti
- https://www.1edtech.org/standards/qti
- https://www.1edtech.org/blog/what-we-made-possible-together-in-2026

## 2. European higher-education interoperability: EWP and ESCI+

The European Commission describes Erasmus Without Paper (EWP) as an online exchange network connecting higher-education institutions' existing mobility-management systems. Institutions retain their own systems and connect them to EWP; the network supports secure digital exchange of mobility information.

A 2026 European higher-education coordination report describes ESCI+ as an evolution with interoperability, user-centred service integration, GDPR compliance and links to wider European initiatives including the European Digital Identity Wallet. It reports a roadmap with functional specifications in 2026, technical development in 2026–2027, user testing/onboarding in 2027 and intended operational deployment at the start of the next Erasmus+ programme in 2028. Treat those dates as roadmap statements, not guaranteed delivery.

**ULMS consequences**
- Add a mobility domain capability: agreements, nominations, incoming/outgoing mobility, learning agreements, recognition decisions and transcript exchange.
- Implement EWP integration as a provider adapter with institution-controlled endpoint registration, service discovery, authentication, retries, correlation, idempotency, audit and reconciliation.
- Keep student identity/card credentials separate from academic source records; support a future European Student Identifier / wallet integration through explicit trust and consent boundaries.
- Design for the ESCI+ transition without hard-coding current network assumptions into academic records.
- Include cross-border data transfer, controller/processor roles, purpose/legal basis, data minimisation and retention review in integration acceptance.

Sources:
- https://erasmus-plus.ec.europa.eu/european-student-card-initiative/ewp
- https://erasmus-plus.ec.europa.eu/european-student-card-initiative/about
- https://erasmus-networks.ec.europa.eu/system/files/2026-09/Meeting%20Report%20Summary%2C%20HEI%20Coordination%20Group%2026%20June%20External.pdf

## 3. Accessibility: WCAG 2.2 as an end-to-end product constraint

ULMS should set WCAG 2.2 AA as its engineering target across authenticated workspaces, administrative consoles, student portals, mobile/PWA views, forms, data tables, dialogs, charts and offline states. Automated scans alone do not establish conformance.

Required evidence includes keyboard-only operation, visible/unobscured focus, screen-reader names and state, zoom/reflow, contrast, target sizes, error identification/recovery, accessible authentication and manual mobile/browser checks. Every module acceptance record should identify its tested routes and assistive-technology/browser combinations.

Source: https://www.w3.org/TR/WCAG22/

## 4. Data architecture: MongoDB transaction boundaries

MongoDB documents multi-document ACID transactions across replica sets and sharded clusters. ULMS should use transactions only where invariants span documents; single-document atomic updates and appropriate embedding remain preferable when they satisfy the domain.

For financial posting, grade publication, tenant lifecycle, approval, configuration promotion and event/outbox writes, acceptance must test transaction rollback, duplicate delivery, retry idempotency, unique-index races, write conflicts, failover and tenant isolation. A transaction API alone is not proof of correct domain semantics.

Source: https://www.mongodb.com/docs/manual/core/transactions/

## 5. Modular platform and extensibility benchmarks

Open edX describes a central platform supported by independently deployed applications and micro-frontends where possible, communicating through stable documented APIs. ULMS should preserve its approved modular workspace architecture while applying the transferable principles: stable domain contracts, explicit service ownership, versioned APIs, independently testable UI slices, and controlled extension points.

An extension/plugin ecosystem additionally needs tenant-scoped permissions, declared capabilities, secret isolation, quotas, compatibility/version policy, audit, sandboxing and revocation. A plugin must never inherit platform-admin or ambient tenant privileges.

Source: https://docs.openedx.org/en/latest/developers/references/developer_guide/architecture.html

## 6. Global workstream-to-research mapping

| ULMS workstream | Research / standards input | Concrete engineering response |
|---|---|---|
| Platform and tenant | Multi-tenant SaaS security, MongoDB | Trusted context propagation, isolation tests, migration and transaction discipline |
| Identity and access | OIDC/OAuth, WebAuthn/MFA, EU identity | Federation, lifecycle, scoped grants, step-up, credential governance |
| Academic administration | Edu-API, EWP | Institutional entities, offerings, mobility, academic calendar and records exchange |
| Learning operations | LTI 1.3, QTI, Common Cartridge | Tool launches, assessment portability, course package import/export |
| Grades and records | Edu-API Gradebook, CLR, Open Badges | Immutable results, transcript/credential export, provenance and revocation |
| People and faculty | Edu-API, privacy engineering | Authoritative person/staff records, effective-dated roles and minimised disclosure |
| Finance and payments | Payment-provider APIs, accounting controls | Double-entry ledger, idempotent payment lifecycle, reconciliation and maker-checker |
| Library services | Resource discovery, metadata standards, access licensing | Catalogue/holdings, digital entitlements, circulation and discovery adapters |
| Communication | Consent/preferences, delivery-provider APIs | Audience policy, template safety, preference enforcement, delivery receipts |
| MAC | Zero-trust and privileged-access governance | Approval, scoped configuration, environment and provider controls |
| MAD | SRE/observability and FinOps | Tenant-aware SLI/SLO, capacity, financial telemetry, alert lifecycle |
| Integrations | Edu-API, EWP, LTI, webhooks | Versioned adapters, signatures, idempotency, retries, reconciliation |
| Developer ecosystem | API lifecycle and software supply chain | SDKs, scoped credentials, extension contracts and compatibility |
| Offline/device | PWA and offline-first design | Device trust, partitioned cache, durable queue and domain-aware conflict resolution |
| Operations/reliability | SRE, backup/DR, deployment security | Jobs, observability, recovery, release controls and Vercel drift detection |
| Analytics/search | Caliper, privacy-aware analytics | Governed metrics, provenance, permission-aware search and exports |

## 7. Priority additions to the 91-module programme

These are requirements to trace into existing modules or formally approve as scope additions; they are not silently added to or counted as new modules:
1. LTI 1.3 migration readiness and secure tool registration under INT/DEV/LRN.
2. Edu-API provider/consumer contract and conformance fixtures under INT/ACA/REC.
3. EWP/ESCI+ mobility adapter and academic recognition workflows under INT/ACA/REC.
4. Portable credential issuance, verification and revocation under REC/DEV.
5. Institution-controlled AI context sharing and governance under IAM/INT/MAC.
6. WCAG 2.2 evidence at every module's acceptance gate.
7. Plugin sandboxing, capability grants and supply-chain review under DEV/IAM/MAC.
8. Replica-set transaction/failover/retry and tenant-negative acceptance under PLT/OPS and every transactional domain.

A formal scope-change record is required before any of these become a new atomic module. Existing 91-module totals remain unchanged by this addendum.
