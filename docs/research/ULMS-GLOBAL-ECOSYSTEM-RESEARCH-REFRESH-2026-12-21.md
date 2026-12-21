# ULMS global ecosystem research refresh — 21 December 2026

This addendum extends the global ecosystem research baseline with current European higher-education interoperability, digital identity, credentials and AI-governance findings. It supplements, rather than replaces, the approved ULMS architecture.

## 1. European higher-education mobility: Erasmus Without Paper

The European Commission's Erasmus Without Paper (EWP) model allows a higher-education institution to retain its existing student-mobility management system and connect it to the EWP network. Digital exchanges cover partner agreements, student nominations, learning agreements, amendments, arrival/departure confirmations and transcripts of records.

**ULMS adoption decision**
- Build EWP as a versioned provider adapter in the integration/orchestration layer; do not make EWP a replacement for ULMS academic records.
- Model mobility workflows with explicit sending/receiving institution, student, agreement version, approval state, effective dates and immutable audit events.
- Use durable delivery, idempotency, correlation IDs, retries and reconciliation for partner-system exchanges.
- Map EWP exchanges to canonical ULMS mobility and transcript records; never silently overwrite authoritative local academic records.
- Keep institutional onboarding, partner credentials, endpoint configuration and operational health under MAC; expose delivery, failure and backlog visibility in MAD.

Reference: https://erasmus-plus.ec.europa.eu/european-student-card-initiative/ewp and https://erasmus-plus.ec.europa.eu/european-student-card-initiative/ewp/how-it-works

## 2. European Digital Identity Wallet and digital learning credentials

Regulation (EU) 2024/1183 establishes the European Digital Identity Framework and requires Member States to provide EU Digital Identity Wallets by the end of 2026. The framework includes secure identity, selective data sharing and electronic attestations of attributes, including academic qualifications. Europass European Digital Credentials for Learning (EDC) support electronically sealed, multilingual and verifiable diplomas, certificates, micro-credentials and other learning records.

**ULMS adoption decision**
- Keep OIDC/federated identity and ULMS account/session identity as separate concerns; add a wallet/credential adapter rather than hard-coding one wallet vendor.
- Design credential issuance and verification around issuer identity, credential schema/version, subject binding, proof/seal validation, validity period, revocation/status checks and audit provenance.
- Support learner-controlled presentation and selective disclosure; do not expose an entire student record when a credential claim is sufficient.
- Map degrees, transcripts, micro-credentials and verified achievements to ULMS records with a durable link to the source award and its revocation state.
- Treat wallet support as an interoperability capability, not a prerequisite for students who do not use a wallet.

References:
- Regulation (EU) 2024/1183: https://eur-lex.europa.eu/eli/reg/2024/1183/oj
- European Commission EUDI framework: https://digital-strategy.ec.europa.eu/en/policies/eudi-regulation
- Europass European Digital Credentials: https://europass.europa.eu/en/european-digital-credentials
- European Digital Credentials for Learning: https://europass.europa.eu/en/european-digital-credentials-learning

## 3. EU AI Act: education-specific governance

The European Commission's current implementation timeline reflects the AI Omnibus changes. The majority of AI Act provisions and transparency requirements apply from 2 August 2026. Rules for high-risk systems in Annex III areas—including specified education use cases—are scheduled to apply from 2 December 2027; high-risk AI embedded in regulated products has a later 2 August 2028 milestone.

The classification depends on the system's intended purpose and actual use. Not every AI feature in an LMS is automatically high-risk. Systems used for access/admission decisions, evaluating learning outcomes, assessing education level or monitoring prohibited behaviour during tests require particular scrutiny against the legal criteria.

**ULMS adoption decision**
- Maintain an AI-system inventory in MAC: purpose, provider/model, data classes, tenant scope, affected people, risk classification, owner, human oversight and lifecycle status.
- Keep AI suggestions separate from authoritative academic decisions. Require human review and appeal routes for consequential student decisions.
- Add provenance, explainability appropriate to the use case, logging, model/version tracking, evaluation, incident handling and opt-out/contestability where required.
- Perform legal classification and risk assessment before activating AI in admissions, grading, progression, proctoring or other consequential education workflows.
- Implement AI literacy and transparency requirements applicable to the actual roles and use cases; do not claim compliance based only on a policy document.

References:
- European Commission AI regulatory framework: https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai
- AI Act implementation timeline: https://ai-act-service-desk.ec.europa.eu/en/ai-act/timeline/timeline-implementation-eu-ai-act

## 4. Interoperability standard selection

The 1EdTech standards portal currently presents the following families as core education interoperability options:
- **Edu-API** for higher-education enterprise data exchange across organisations, courses, enrolments and outcomes.
- **LTI 1.3 / LTI Advantage** for secure tool launches and learning-tool services, including assignment/grade exchange.
- **QTI 3.0** for portable assessment items, tests and results, with accessible assessment support.
- **Caliper Analytics** for consistent learning-activity event data.
- **CASE** for competencies and academic standards.
- **Open Badges and CLR** for verifiable, portable achievement and learner records.
- **Common Cartridge** for content packaging and exchange.
- **OneRoster 1.2** where K–12 roster/gradebook exchange is needed; it is not a substitute for higher-education Edu-API.

**ULMS adoption decision:** implement adapters and canonical mappings at bounded integration seams. Preserve ULMS domain ownership and tenant isolation. Standards adoption does not imply 1EdTech certification or conformance.

References:
- Standards portal: https://standards.1edtech.org/
- Edu-API: https://www.1edtech.org/standards/edu-api
- LTI: https://www.1edtech.org/standards/lti
- QTI 3.0: https://www.imsglobal.org/spec/qti/v3p0/impl/

## 5. Privacy, accessibility, offline and data foundations

- **GDPR:** Articles 5 and 25 require purpose limitation, data minimisation and data protection by design/default. Translate this into domain-level field minimisation, role/attribute-based access, retention, subject rights, audit and controlled exports.
- **WCAG 2.2:** use the current W3C Recommendation as the accessibility target. Combine automated checks with keyboard, screen-reader, zoom/reflow and real workflow testing; do not equate automated linting with conformance.
- **PWA/offline:** service workers can be stopped by the browser and restarted for events; they are not permanent background daemons. ULMS synchronization must use durable local queues, idempotent commands, explicit conflict policy, bounded retries and visible reconciliation state.
- **MongoDB:** multi-document ACID transactions are appropriate when a business invariant spans documents/collections. Prefer single-document atomicity or embedding where appropriate; run replica-set transaction tests for workflows that require multi-document atomicity.

References:
- GDPR Articles 5 and 25: https://eur-lex.europa.eu/eli/reg/2016/679
- WCAG 2.2: https://www.w3.org/TR/wcag/
- MDN offline/background operation: https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Offline_and_background_operation
- MongoDB transactions: https://www.mongodb.com/docs/manual/core/transactions/

## 6. Repository audit correction after recent merges

The development repository mainline also includes the subsequent verified delivery and reconciliation changes:
- PR #900: corrected the ecosystem research/audit baseline and catalogue status reporting.
- PR #901: corrected repository-access documentation after write access to the recovered repository was verified.
- PR #902: expanded the global ecosystem research refresh and recorded the post-reconciliation delivery checkpoint.
- PR #903: added the OFF-005 Ed25519 device proof-of-possession challenge/verifier foundation, with unit tests and explicit production-integration boundaries.
- PR #904: corrected the stale research-refresh module-count snapshot to the canonical 55/36 baseline.
- PR #905: added the OPS-006 disaster-recovery readiness evaluator and focused tests; the PR passed all five observed required workflows and was squash-merged (commit `6e3f85477d41f05e5f8e098d80fd0076551c8983`). This remains an implementation foundation, not a production recovery service or accepted module.
- PR #906: added the Open edX, Moodle, Sakai and Frappe Education comparison and ULMS architecture lessons; all four observed required workflows passed and the PR was squash-merged (commit `189d8ea9d176c33aa6a80d296df22c7fbe59f1ce`).
- Recovered repository PR #313: reconciled the canonical 91-module catalogue, frontend catalogue data, traceability matrix and integrity tests.

The current canonical programme baseline is **91 modules / 16 workstreams / 55 In progress / 36 Planned / 0 fully implemented and verified** (21 December 2026). This supersedes the earlier 52/39 snapshot above. Status describes roadmap work state; it does not imply production readiness. The OFF-005 proof verifier, LIB-001, PPL-002 and INT-004 increments remain partial foundations, not accepted modules.

## 7. Priority workstream consequences

1. **International mobility and credentials:** add EWP and EDC/EUDI adapters to integration/developer workstreams; connect to student, academic records, transcripts and partner institutions.
2. **AI governance:** strengthen MAC AI inventory/approval and MAD risk/usage visibility before enabling consequential education AI.
3. **Interoperability:** prioritize Edu-API, LTI, QTI and Caliper in the standards adapter backlog; use OneRoster only where institutional context warrants it.
4. **Trust and privacy:** add credential verification, selective disclosure, consent/provenance and retention to identity, records and transcript modules.
5. **Offline reliability:** ensure sync semantics are durable and server-authoritative; never treat a locally queued operation as committed.
6. **Evidence:** add conformance fixtures, contract tests, partner sandbox tests and module-specific acceptance evidence before marking any integration complete.

This research refresh is a design and backlog input, not a legal opinion, standards certification or claim that ULMS currently implements EWP, EUDI, EDC or AI Act compliance.


## 8. Open-source higher-education and LMS ecosystem comparison

This comparison is an architectural and product-capability review, not a recommendation to copy another platform wholesale. Reuse must pass license, dependency, security, accessibility, maintenance and tenant-isolation review.

### Open edX — learning platform and React micro-frontends
Open edX documents a platform composed of a Django-based core, independently deployable applications and React micro-frontends. Its frontend-platform provides shared services such as authenticated API clients, analytics, logging, internationalization and application initialization.

**ULMS lessons**
- Preserve shared frontend platform services for authentication, tenant context, telemetry, localization and error handling rather than reimplementing these separately in each workspace.
- Keep learning-content authoring and learner delivery as separate capabilities with explicit contracts.
- Use independently deployable frontends only where operational ownership and release cadence justify the complexity; ULMS's approved workspace shell remains the integration point.
- Review API stability before adopting external integrations; an available REST endpoint is not automatically a stable contract.

References: https://docs.openedx.org/en/latest/developers/concepts/platform_overview.html, https://github.com/openedx/frontend-platform, https://docs.openedx.org/projects/edx-platform/en/release-teak/concepts/extension_points.html

### Moodle — plugin architecture and extension governance
Moodle documents an application core surrounded by typed plugins, with plugin-specific APIs and common installation, upgrade, permission and configuration mechanisms. Its architecture guidance emphasizes extension through plugins instead of modifying core code.

**ULMS lessons**
- Adopt a governed extension contract: manifest, stable API version, declared permissions, lifecycle hooks, migration policy, compatibility constraints and security review.
- Keep institution-specific extensions outside core domain modules.
- MAC should own extension registration, enablement, version compatibility and emergency disablement; MAD should expose failures and extension health.
- Do not treat plugin isolation as automatic: every extension still needs tenant-context enforcement, resource quotas and audit.

Reference: https://docs.moodle.org/dev/Moodle_architecture

### Sakai — campus learning, roles and interoperability
Sakai describes a campus learning environment spanning course design, assessment, feedback, messaging, discussions, configurable roles and permissions, LTI and deeper APIs. Its project is community-developed and institution-governed.

**ULMS lessons**
- Validate faculty workflows as end-to-end teaching journeys: course resources, assessment, submissions, feedback, discussions and release controls.
- Treat role and permission administration as a platform capability with auditable institutional governance.
- Use LTI for external learning tools while retaining ULMS as the authoritative owner of academic records and tenant policy.
- Maintain accessible workflows and institution-specific configuration without forking core product behavior.

References: https://github.com/sakaiproject/sakai, https://www.sakailms.org/sakai-lms-features/

### Frappe Education — academic administration and finance
Frappe Education is a separate open-source education-management application for the Frappe/ERPNext ecosystem. Its documented capabilities include student and teacher records, admissions, programmes/courses, attendance, fees, scheduling and a student portal; ERPNext supplies broader accounting and business processes.

**ULMS lessons**
- Keep academic fee schedules, student billing, payment orchestration and the financial ledger as separate but connected domains.
- Model student lifecycle and academic scheduling as explicit workflows, not generic CRUD pages.
- Evaluate education-specific operational journeys for the student and staff workspaces.
- Do not import its data model or assumptions without mapping them to ULMS multi-tenant identity, academic structures and MongoDB-native transaction boundaries.

References: https://github.com/frappe/education, https://docs.frappe.io/education/introduction, https://docs.frappe.io/erpnext/education-module-in-erpnext

### Cross-platform architectural conclusions

| Capability | Research-informed ULMS direction |
|---|---|
| Frontend platform | Shared React/TypeScript shell, common authenticated API client, tenant-aware navigation, localization, telemetry and design-system primitives |
| Extensibility | Versioned extension/plugin contracts with permissions, lifecycle, migration and compatibility governance |
| Learning operations | Separate authoring, delivery, assessment, feedback and analytics contracts |
| Academic administration | Canonical student, staff, course, programme, term, timetable, attendance and financial domain boundaries |
| Interoperability | Edu-API for higher-education enterprise data, LTI for tool integration, QTI for assessment exchange and Caliper for learning events |
| Governance | MAC for tenant/platform policy and extension controls; MAD for operational health, usage, failure and delivery visibility |
| Security | Enforce tenant scope in APIs, background jobs, storage, caches, exports and extension execution; verify with same-role integration tests |
| Reuse | Prefer standards and bounded adapters over copying entire application subsystems; audit each candidate's license and security posture |

No platform reviewed here removes the need for ULMS's own multi-tenant controls, MongoDB-native transaction model, institutional governance, MAC/MAD, offline synchronization or complete 91-module scope.
