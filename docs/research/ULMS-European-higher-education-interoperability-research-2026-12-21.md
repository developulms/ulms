# European higher-education interoperability research for ULMS

**Research date:** 21 December 2026  
**Scope:** European higher-education data exchange, mobility administration, student cards and portable digital credentials.

## Executive recommendation

ULMS should remain globally interoperable through versioned adapters, while adding a first-class European interoperability profile. Do not make EU formats the internal database schema. Preserve ULMS canonical academic, identity, enrollment and records domains; translate to/from external models at integration boundaries with provenance, versioning, consent and tenant isolation.

## 1. European Learning Model (ELM)

The European Commission's European Learning Model is a multilingual data model for learning opportunities, qualifications, accreditation and credentials across formal, non-formal and informal learning. It is designed to improve comparability, portability and transparency across countries and languages. Official ELM artefacts include ontology and application profiles; the ELM browser also exposes JSON Schema and RDF/SHACL artefacts.

**ULMS application**
- Create an ELM adapter for course/programme catalogue, qualification metadata, learning outcomes and credentials.
- Preserve external ELM identifiers, profile/version, language and source provenance alongside canonical ULMS identifiers.
- Map national and institutional extensions explicitly; do not silently flatten local qualification semantics.
- Add conformance fixtures for multilingual text, qualification levels, learning opportunity data, accreditation and credential records.

References: https://europa.eu/europass/elm-browser/index.html and https://europass.europa.eu/en/european-learning-model-stakeholders.

## 2. European Digital Credentials for Learning (EDC)

The European Digital Credentials for Learning infrastructure supports issuing, viewing, storing, sharing and verifying electronically sealed learning credentials. The European Commission describes EDC as JSON-LD credentials aligned with W3C Verifiable Credentials v1.1 and as an application profile of ELM. Issuer, Viewer and Wallet components and open-source integration resources are available.

**ULMS application**
- Provide a credential issuer adapter for approved diplomas, transcripts, micro-credentials and certificates.
- Add credential verification for issuer trust, proof/signature, validity, status/revocation and credential schema/profile.
- Give learners control over sharing and disclosure; never expose a complete transcript when a narrower proof is sufficient.
- Keep issuance approval separate from grade entry and transcript publication; only authorized academic-record workflows may trigger credential issuance.
- Store credential identifiers, status and provenance; do not use a credential itself as an authentication session.

References: https://europass.europa.eu/en/information-developers and https://europass.europa.eu/en/european-digital-credentials.

## 3. Erasmus Without Paper (EWP)

Erasmus Without Paper connects existing higher-education mobility management systems through APIs and a network. The documented mobility lifecycle includes institutional agreements, student nomination, tripartite learning agreements, changes, arrival/departure confirmations and transcript-of-records exchange.

**ULMS application**
- Build EWP as a provider adapter rather than replacing institutional student/mobility records.
- Link EWP mobility agreements to admissions, student identity, course offerings, enrollment, academic calendars, recognition decisions and transcript workflows.
- Model partner institution identifiers, nomination status, learning-agreement versions and approval/signature provenance.
- Make retries and callbacks idempotent; use durable event/outbox processing and explicit reconciliation for partner-side state changes.
- Ensure students and authorized staff can see mobility status without granting partner institutions broad tenant access.

References: https://erasmus-plus.ec.europa.eu/european-student-card-initiative/ewp and https://erasmus-plus.ec.europa.eu/nl/european-student-card-initiative/ewp/how-it-works.

## 4. European Student Card (ESC) and ESC-R

The European Student Card Initiative connects student cards and services across participating institutions. The ESC-R technical documentation identifies API v2 as the recommended version and supports management by associated third-party processors. Institutional onboarding is controlled through the ESC-Router and requires an authorized institutional representative.

**ULMS application**
- Add an ESC-R adapter for card number issuance/management and service directory integration.
- Treat the card number as a scoped external identifier, not as a login credential or universal student identity.
- Bind card issuance to verified active student membership and institution authorization.
- Keep the ESC-R institution/processor registration and API tokens in MAC-managed secret references with rotation and audit.
- Provide card lifecycle states and revocation handling without changing the underlying academic identity record.

References: https://erasmus-plus.ec.europa.eu/european-student-card-initiative and https://erasmus-plus.ec.europa.eu/european-student-card-initiative/card/get-started.

## 5. Standards mapping to the ULMS programme

| European capability | ULMS modules and platform services |
|---|---|
| ELM learning opportunities and qualifications | ACA, LRN, INT-001, DEV-003 |
| EDC issuance and verification | REC-005, REC-003, INT-001, IAM-008, DEV-003 |
| Erasmus mobility lifecycle | ACA-006, ACA-001, REC-005, PPL-001, INT-001–005 |
| European Student Card | PPL-001, IAM-006, INT-001, MAC-004 |
| Partner API credentials and lifecycle | IAM-008, DEV-002, MAC-004 |
| Durable partner exchange and reconciliation | INT-002, INT-003, OPS-002, OPS-003 |

## 6. Cross-cutting acceptance requirements

1. All external institution, student, course, mobility and credential identifiers are namespaced by provider and tenant.
2. All imports validate schemas and profile versions before writing canonical records.
3. All outbound exchanges use durable event delivery, idempotency keys, bounded retries, replay protection and reconciliation.
4. Partner credentials are resolved from MAC-governed secret references; never embed secrets in provider configuration documents or logs.
5. Consent, purpose, data minimisation, retention and learner disclosure are explicit for cross-border data exchange.
6. Credentials and mobility decisions preserve issuer, signer, approver, timestamp, version and source provenance.
7. Integration acceptance includes cross-tenant negative tests, partner sandbox conformance and failure/replay scenarios.

## Conclusion

The European profile should be a governed integration layer within ULMS's existing ecosystem. ELM and EDC strengthen qualifications and portable credentials; EWP covers cross-institution mobility; ESC-R supports student-card services. These capabilities complement rather than replace ULMS's canonical academic, finance, records, identity, MAC/MAD and MongoDB-native platform foundations.
