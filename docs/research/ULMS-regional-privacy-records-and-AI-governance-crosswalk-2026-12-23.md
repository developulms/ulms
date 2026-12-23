# ULMS regional privacy, student-records and AI governance crosswalk — 2026-12-23

**Purpose:** translate authoritative regional privacy, education-record and AI-governance sources into configurable ULMS architecture requirements. This is engineering research, not legal advice, a legal applicability determination, or a certification of compliance.

## 1. Design principle

ULMS serves institutions across jurisdictions. Do not encode one country's legal assumptions as universal platform behavior. Keep a canonical tenant-owned domain model and provide institution/jurisdiction policy profiles, effective dates, data classifications, configurable retention schedules, disclosure rules and auditable policy decisions.

Legal applicability depends on the institution, its activities, the data subject, processing purpose, location, contractual arrangements and applicable public/private-sector rules. Each institution must obtain its own legal and privacy review.

## 2. Regional reference crosswalk

| Jurisdiction / framework | Authoritative reference | Engineering implications for ULMS |
|---|---|---|
| Quebec — Act respecting the protection of personal information in the private sector (as amended by Law 25) | [Official consolidated Act, sections 3.1–3.4 and 17](https://www.legisquebec.gouv.qc.ca/en/pdf/cs/P-39.1.pdf); [CAI Law 25 changes](https://www.cai.gouv.qc.ca/protection-renseignements-personnels/sujets-et-domaines-dinteret/principaux-changements-loi-25) | Provide accountable privacy-officer metadata; governed privacy policies; retention/destruction controls; privacy impact assessment workflow for covered system/service projects; structured portability support; and an approval gate plus written safeguards assessment for covered disclosures outside Quebec. |
| Canada — PIPEDA, where applicable | [Office of the Privacy Commissioner: fair information principles](https://www.priv.gc.ca/en/privacy-topics/privacy-laws-in-canada/the-personal-information-protection-and-electronic-documents-act-pipeda/p_principle/) | Record collection purposes and consent/legal authority; minimize collection and disclosure; implement accuracy/rectification, retention, safeguards, transparency, access and complaint workflows; maintain accountability for processors and service providers. PIPEDA does not apply identically to every public university or provincial institution; determine applicability per institution and activity. |
| United States — FERPA, where applicable | [U.S. Department of Education: What is FERPA?](https://studentprivacy.ed.gov/faq/what-ferpa); [covered institutions](https://studentprivacy.ed.gov/faq/which-educational-agencies-or-institutions-does-ferpa-apply) | Enforce eligible-student rights, record access/review and amendment workflows, disclosure authorization/exception tracking, education-record access logs and institution-controlled redisclosure rules. FERPA coverage is tied to qualifying educational agencies/institutions and Department of Education funding; do not assume every institution is covered. |
| European Union — GDPR | [European Commission: GDPR principles](https://commission.europa.eu/law/law-topic/data-protection/information-business-and-organisations/principles-gdpr_en) | Support lawful-basis and purpose records, data minimization, accuracy, storage limitation, integrity/confidentiality, accountability, data-subject requests, processor governance and privacy-by-design. Avoid treating consent as the only possible lawful basis. |
| European Union — AI Act | [European Commission: AI Act](https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai); [education and vocational training](https://ai-act-service-desk.ec.europa.eu/en/education-and-vocational-training) | Classify AI by intended purpose and actual use. For applicable high-risk education/employment use cases, design risk management, data governance, logging, documentation, human oversight, accuracy, robustness and cybersecurity controls. Do not label all educational AI high-risk by default. |
| International — accessibility | [W3C WCAG 2.2](https://www.w3.org/TR/WCAG22/) | Use WCAG 2.2 as the product engineering baseline across all role journeys, workspaces, charts, forms, tables, admin consoles and offline/device flows; supplement automated tests with keyboard and assistive-technology testing. |

## 3. ULMS implementation requirements

### 3.1 Tenant policy and governance (MAC)

- Provide jurisdiction and institutional policy profiles with explicit version, effective date, owner, approval state and review date.
- Maintain a data inventory linking data classes, purposes, systems, processors, storage locations, recipients and retention schedules.
- Provide a privacy impact assessment workflow with scope, data-flow inventory, risk register, mitigations, consultation evidence, approval and reassessment triggers.
- Gate cross-border disclosure/export using institution-configured rules, destination, processor/subprocessor, contract and safeguards evidence.
- Store policy and secret references, not raw secrets, in the platform configuration plane.
- Keep platform-wide defaults distinct from tenant-approved policies; no platform default may silently override stricter institutional requirements.

### 3.2 Student and staff records

- Track provenance, purpose, data classification, source, effective dates and correction history.
- Support access, correction/rectification, portability/export and deletion/retention review workflows subject to applicable record-retention and legal-hold rules.
- Separate operational profile data, official academic records, assessment evidence, financial records and audit evidence.
- Apply field-level authorization and purpose-limited disclosure to student, staff, faculty, finance, library and analytics interfaces.
- Do not silently erase immutable grade, transcript, financial or audit history; use governed correction, supersession and retention workflows.

### 3.3 Analytics, search, exports and AI

- Enforce source authorization before search indexing, query execution, aggregation, export creation and download.
- Use data minimization, cohort suppression and purpose-specific field allowlists for analytics.
- Bind exports to requester, tenant, purpose, approved recipient, expiry, retention and execution-time reauthorization.
- Maintain an AI use-case register containing intended purpose, affected workflow, data sources, risk classification rationale, human reviewer, model/provider, version, evaluation evidence and change history.
- Keep consequential admissions, grading, progression and employment decisions under institution-defined human authority where required; AI output must not silently become an authoritative academic or personnel decision.

### 3.4 Security, incident response and audit

- Log access to sensitive records, policy changes, disclosures, exports, identity changes and privileged actions with tenant, actor, purpose, decision and correlation identifiers.
- Avoid logging credentials, access tokens, full sensitive payloads or unnecessary personal data.
- Maintain incident triage, risk assessment, containment, evidence preservation, notification-decision and corrective-action workflows configurable by jurisdiction.
- Use least-privilege service identities, encryption, key rotation, processor controls and tested recovery procedures.

## 4. Acceptance tests to add to the 91-module programme

1. Tenant policy resolution is deterministic, versioned and fail-closed when a required policy is missing or expired.
2. A user cannot read, search, export or infer another tenant's restricted personal or academic data.
3. Data-subject access and correction requests are authorized, traceable, scoped and linked to source records.
4. Retention expiry, legal holds, deletion and anonymization are separate, auditable decisions; no generic cascade may destroy official records.
5. Cross-border transfers and external processors cannot be enabled without the institution's required assessment and approval evidence.
6. Search, analytics and AI workflows enforce the same source-level permissions and data classifications as primary record APIs.
7. Applicable high-risk AI workflows retain human oversight, rationale, model/version traceability and review/appeal evidence.
8. Incident workflows capture severity, affected data classes, risk assessment, notification decision, timestamps and remediation evidence.
9. Accessibility checks cover complete critical journeys, including authentication, student records, grading, finance, MAC and MAD.
10. Tests use synthetic, tenant-isolated data and never seed production demo records.

## 5. Module mapping and delivery lanes

- **PLT / MAC:** policy profiles, jurisdiction configuration, privacy governance and cross-border controls.
- **IAM:** purpose-aware authorization, privileged review, identity lifecycle and audit.
- **PPL / REC:** student/staff record access, correction, retention, transcript provenance and disclosure history.
- **ANA / DEV:** source-authorized search, analytics, export and API disclosure controls.
- **LRN / ACA:** educational AI use-case governance, human review and assessment integrity.
- **OPS / INT:** processor inventory, incident response, secure integrations, data location and recovery.
- **All 91 modules:** data classification, least privilege, audit, retention and WCAG acceptance must be evaluated in the module-specific test plan.

## 6. Sources and review notes

- Quebec consolidated private-sector Act: https://www.legisquebec.gouv.qc.ca/en/pdf/cs/P-39.1.pdf
- Commission d'accès à l'information du Québec, Law 25 changes: https://www.cai.gouv.qc.ca/protection-renseignements-personnels/sujets-et-domaines-dinteret/principaux-changements-loi-25
- Office of the Privacy Commissioner of Canada, PIPEDA principles: https://www.priv.gc.ca/en/privacy-topics/privacy-laws-in-canada/the-personal-information-protection-and-electronic-documents-act-pipeda/p_principle/
- U.S. Department of Education, FERPA: https://studentprivacy.ed.gov/faq/what-ferpa
- European Commission, GDPR principles: https://commission.europa.eu/law/law-topic/data-protection/information-business-and-organisations/principles-gdpr_en
- European Commission, AI Act: https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai
- W3C, WCAG 2.2: https://www.w3.org/TR/WCAG22/

**Status:** research and engineering requirements only. This document does not mark any module implemented, accepted, legally compliant or production-ready.


## Québec and Canadian operational requirements — source refresh, 2026-12-23

The following is a product-engineering crosswalk, not a legal opinion. Applicability depends on the institution's legal form, activities, data subjects, contracts, hosting and jurisdictions.

### Québec private-sector Law 25 / Act respecting the protection of personal information in the private sector

The Commission d’accès à l’information du Québec explains that a private-sector organization must conduct a privacy impact assessment (ÉFVP/PIA) before developing, acquiring or redesigning an information system or electronic service involving personal information, and before communicating personal information outside Québec. For an out-of-Québec transfer or outsourcing, the assessment must support adequate protection and the transfer must be covered by a written agreement; the organization remains accountable. Privacy settings for public-facing technology should be privacy-protective by default. These obligations should be translated into a platform deployment gate and vendor/data-location inventory, not treated as a checkbox after deployment.

ULMS requirements:
- MAC maintains the data inventory, purpose, sensitivity classification, hosting/processing locations, subprocessors and transfer register.
- Before a tenant enables a non-Québec region or external processor, require an approved ÉFVP, adequate-protection decision, written transfer/processing terms and documented accountable owner.
- PIA evidence is versioned and tied to system/service changes, data classes, vendor versions and approval dates.
- Privacy-by-default controls cover analytics, learner monitoring, exports, AI features, support access and demo fixtures.
- A retention schedule supports deletion or legally permitted anonymization; preserve holds and audit evidence without retaining unnecessary personal data.
- Incident workflow records all confidentiality incidents, risk assessment, mitigation, required notifications and the incident register. The CAI says organizations must assess serious-harm risk and notify the Commission and affected people when the threshold is met.

### Canada / PIPEDA and provincial overlays

PIPEDA's ten fair-information principles include accountability, identifying purposes, consent, limiting collection, limiting use/retention/disclosure, accuracy, safeguards, openness, individual access and challenging compliance. It applies to covered private-sector commercial activities and certain interprovincial/international flows; do not assume it displaces Québec's private-sector statute for Québec operations. Model jurisdiction and legal applicability as tenant/institution policy profiles, with counsel-approved mappings.

### United States / FERPA

Where an institution or transaction is subject to FERPA, ULMS must support education-record access controls, legitimate educational interest, disclosure logging, correction workflows, retention/disclosure evidence and carefully scoped service-provider arrangements. FERPA applicability must be assessed institution-by-institution; do not apply it as a universal global default.

### European Union / GDPR and AI Act

Retain GDPR purpose limitation, minimization, accuracy, storage limitation, integrity/confidentiality and accountability as design controls where GDPR applies. AI used to determine access to education or course/professional progression may fall into high-risk categories under the AI Act. The Commission's current timeline states that the relevant Annex III high-risk obligations apply from 2 December 2027 after the 2026 Omnibus adjustment. ULMS should therefore maintain an AI use-case register, classification rationale, human oversight, traceability, data governance and appeal/review paths before activating consequential educational AI.

### Sources checked 2026-12-23
- Québec CAI, privacy impact assessment requirements and Law 25 changes: https://www.cai.gouv.qc.ca/protection-renseignements-personnels/sujets-et-domaines-dinteret/principaux-changements-loi-25
- Québec CAI, use and communication of personal information / transfers outside Québec: https://www.cai.gouv.qc.ca/protection-renseignements-personnels/information-entreprises-privees/utilisation-communication-renseignements-personnels
- Québec CAI, confidentiality incidents and security measures: https://www.cai.gouv.qc.ca/protection-renseignements-personnels/information-entreprises-privees/incidents-confidentialite-mesures-securite-entreprises
- Office of the Privacy Commissioner of Canada, PIPEDA fair information principles: https://www.priv.gc.ca/en/privacy-topics/privacy-laws-in-canada/the-personal-information-protection-and-electronic-documents-act-pipeda/p_principle/
- U.S. Department of Education, FERPA: https://studentprivacy.ed.gov/faq/what-ferpa
- European Commission, AI Act: https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai

**Status:** design requirements and source register only; not a legal applicability determination, certification or compliance claim.


## Cross-border processing and operational evidence refresh — 2026-12-23

### Québec Law 25: transfer and service-provider activation gate
Section 17 of Québec's private-sector privacy statute requires an assessment before communicating personal information outside Québec or entrusting an outside-Québec provider with collection, use, communication or storage. The assessment includes sensitivity, purpose, safeguards (including contractual safeguards) and the receiving jurisdiction's legal framework. Communication is permitted only where adequate protection is established, and a written agreement must reflect the assessment and mitigation terms.

ULMS implementation requirements:
- Capture actual processing and storage locations, backup/DR locations, subprocessors and support-access jurisdictions for every vendor and integration.
- Require a completed privacy impact assessment, adequacy conclusion, approved safeguards and written agreement before activating a transfer path.
- Reassess when the data category, purpose, vendor, subprocessor, jurisdiction or service architecture changes.
- Record the accountable institution, approver, assessment date, evidence links and next review date.
- Do not infer residency from billing address, account region or a vendor's marketing statement.

### PIPEDA accountability and breach records
The privacy management programme should identify an accountable privacy official, documented policies, staff training, vendor oversight and evidence of ongoing review. Maintain a breach register for every privacy breach and preserve the rationale for whether a real risk of significant harm triggers reporting and notification. Do not reduce breach handling to a single boolean flag.

### FERPA and GDPR as separate policy overlays
- FERPA workflows should model school-official and legitimate-educational-interest conditions, parent/eligible-student rights, disclosure records and applicable exceptions.
- GDPR workflows should model lawful basis, purpose limitation, data minimization, accuracy, retention, data-subject rights, processor contracts, security and international transfer mechanisms.
- Keep legal applicability decisions institution- and processing-specific. A single generic consent field is not a sufficient compliance model.

### AI governance in education
Maintain a use-case inventory with intended purpose, decision influence, affected populations, data sources, provider/model version, human oversight, logging, monitoring, transparency and appeal routes. Do not label all educational AI as high-risk by default; assess the actual purpose and Annex III criteria. The updated EU AI Act timeline sets Annex III high-risk obligations from 2 December 2027 and Annex I product-embedded high-risk obligations from 2 August 2028.

### Primary sources
- Québec Act respecting the protection of personal information in the private sector: https://www.legisquebec.gouv.qc.ca/en/pdf/cs/P-39.1.pdf
- Commission d'accès à l'information du Québec: https://www.cai.gouv.qc.ca/protection-renseignements-personnels/information-entreprises-privees/utilisation-communication-renseignements-personnels
- Office of the Privacy Commissioner of Canada — accountability: https://www.priv.gc.ca/en/privacy-topics/privacy-laws-in-canada/the-personal-information-protection-and-electronic-documents-act-pipeda/p_principle/principles/p_accountability/
- Office of the Privacy Commissioner of Canada — breach obligations: https://www.priv.gc.ca/en/privacy-topics/privacy-for-businesses/privacy-breaches-at-your-business/gd_pb_201810/
- U.S. Department of Education — FERPA: https://studentprivacy.ed.gov/ferpa
- GDPR: https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng/
- European Commission AI Act timeline: https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai

**Status:** design and governance requirements only; not a legal applicability determination, certification or compliance claim.
