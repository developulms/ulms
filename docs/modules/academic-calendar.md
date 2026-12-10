# Academic calendar and term management

## Scope

The first academic domain module provides tenant-scoped academic-year calendars and bounded embedded terms. A calendar stores its year code, display name, IANA timezone, start/end dates, lifecycle status, creator/updater attribution and terms.

Terms are embedded because the term list is bounded (maximum 16) and calendar/term details are normally read and published together. Each term stores code, name, date range and lifecycle status. Unbounded activity history, enrolments and student records remain separate collections.

## Workflows implemented

- Create a draft calendar with validated year code, name, timezone and date range.
- Validate term codes, names, date boundaries, duplicate codes and overlapping periods.
- List calendars within the active tenant.
- Read a calendar by ID within the active tenant.
- Update draft calendar metadata (year code, name, IANA timezone and date range) only with the current canonical `updatedAt` version; stale writes are rejected and MongoDB compare-and-set is enforced. Existing term ranges are revalidated before the metadata update.
- Replace terms on a draft calendar only when the caller supplies the current canonical `updatedAt` version; stale writes are rejected with a conflict and the compare-and-set is enforced in MongoDB.
- Publish a draft calendar only when it contains at least one term.
- Activate only a scheduled term in a published calendar; only one term may be active at a time.
- Complete only the currently active term in a published calendar. Activation and completion both require their dedicated permission and current calendar version token.
- Archive a published calendar only when none of its terms is active; reopen only calendars that were previously published. Both transitions require their own permission and current `expectedUpdatedAt` version.
- Record create, metadata-update, term-update, publish, term-activation, term-completion, archive and reopen events in the transactional outbox in the same MongoDB transaction as the calendar write.
- Persist an immutable tenant-scoped calendar snapshot for each successful lifecycle mutation in that same transaction; history is read-only and cursor-paginated.

## Immutable revision history

The revision API, transaction contract, migration and indexes, frontend behavior and verification evidence are specified in [Academic calendar version history](../engineering/academic-calendar-version-history.md). Each successful calendar lifecycle mutation stores its immutable snapshot in the same transaction as the state change and outbox event. The read-only history endpoint is tenant-authorized and bounded to 1–100 records per page.

## Authorization

API routes declare separate create/read/update/publish/archive/reopen/term.activate/term.complete permissions. Metadata and term updates require `academic.calendar.update` and an exact `expectedUpdatedAt` token; the service rechecks draft state, authorization and current version inside the transaction. Domain services repeat authorization using the trusted tenant principal. Publishing also checks the resource's current draft state through an ABAC condition. The configured credential resolver remains fail-closed until a real identity provider/session adapter is installed.

## MongoDB

Migration 0003 creates the `academic_calendars` collection with strict JSON Schema validation and a unique `(tenantId, academicYearCode)` index plus `(tenantId, status, startDate)` query index. The term array is bounded at 16. The service enforces unique term codes and non-overlapping periods.

## Next implementation backlog

Issue [#133 — academic calendar governance](https://github.com/developulms/ulms/issues/133) tracks the remaining work as four coordinated work packages: effective-dated tenant/institution date policies; safe term cancellation/rollback; guarded restore from an immutable historical revision by creating a new revision (never editing history); and timetable/course-offering/enrolment integration with live replica-set, tenant-isolation, concurrency and rollback acceptance. These capabilities are not implemented yet and must not be represented as delivered.

## Not yet implemented

- Restoring a historical snapshot and term cancellation/rollback workflows.
- Registration windows, examination windows, holidays and institution-specific date rules.
- Timetable, course offering and enrolment integration.
- Real identity-provider role grants and browser end-to-end/accessibility tests against a configured provider.
- Production replica-set migration/backup/restore verification.

**Status:** Tenant-scoped create/list/read, draft metadata editing and term replacement with optimistic concurrency, publish, guarded term activation/completion, published-calendar archive and previously-published calendar reopen with dedicated permissions and transactional outbox events are implemented. The approved ULMS interface supports calendar list/create, draft metadata editing, draft term editing, publish, term activation/completion, archive and reopen actions. PR #115 delivered the draft metadata API and editor; all five exact-head CI/security/governance checks passed before merge. Live replica-set HTTP coverage verifies cross-tenant denial, successful metadata and term updates, stale-version rejection, active-term archive prevention, archive/reopen transitions and tenant-scoped outbox events. Outbox-failure rollback coverage includes metadata updates and archival. PR #130 merged as `4940ab2b559e43d75727b7f3d2a91e8a6d9cca53` after exact-head CI/typecheck/build/tests, CodeQL, Dependency Review and repository governance passed. It adds migration 0009, immutable tenant-scoped snapshots for create, metadata update, term update, publish, term activation/completion, archive and reopen; bounded tenant-authorized revision history; and a responsive frontend History viewer with pagination and sign-out/institution-switch cleanup. Replica-set tests cover cross-tenant denial, lifecycle snapshots, cursor boundaries, invalid cursors/limits and outbox rollback. The module remains in progress: historical snapshot restore, term cancellation/rollback, institutional date policies, timetable/enrolment integration and full production acceptance remain outstanding.


## Effective-dated institutional academic-calendar policies — foundation

Migration `0010` introduces a strict tenant-owned `academic_calendar_policies` collection. It stores immutable policy versions by tenant and policy code, publication lifecycle state, timezone, effective-from/effective-to boundaries, academic-year boundary, bounded term-duration/count/gap rules, registration and examination window lengths, and bounded holiday definitions. Unique tenant/code/version and tenant/effectivity indexes are created. The migration is forward-only and upgrades an existing collection validator with `collMod`.

Migration 0011 adds a tenant/policy-code publication guard with a unique key and strict validator. The publication service increments that shared guard inside the same MongoDB transaction before checking for an overlapping published effective period. Competing publishers therefore contend on one tenant/code document; MongoDB transaction write-conflict handling serializes the check-and-publish operation. The API now exposes a dedicated academic.calendar.policy.publish permission and writes the publication outbox event in the same transaction as the status change. This is a first publication-enforcement slice, not complete institutional policy enforcement.


## Policy authoring API — draft foundation

The policy API now exposes tenant-authorized draft creation, bounded listing and single-version reads at `/academic/calendar-policies`. Draft creation assigns the next tenant/policy-code version inside a MongoDB transaction, persists through the tenant-scoped repository, and appends `academic.calendar.policy.draft-created` to the transactional outbox in that same transaction. The unique tenant/policy-code/version index rejects concurrent duplicate version assignment. Input validation rejects unsupported fields, invalid IANA timezones, impossible academic-year boundaries, inconsistent term bounds, invalid effectivity ranges, duplicate holidays and malformed dates.

**Still not delivered:** policy retirement lifecycle, full replica-set concurrency/rollback acceptance, registration/examination-window and holiday enforcement, and frontend policy management UI. Draft editing is now available through the optimistic-concurrency endpoint described below. Publication overlap checks now use a shared tenant/code guard and transactional outbox, but production acceptance still requires live concurrent-publisher tests on a replica set. Draft creation and publication do not yet automatically make a policy govern existing or newly created calendars.

## Draft institutional policy editing — implementation increment

Draft policy versions can now be edited through `PATCH /academic/calendar-policies/:policyId`. The request supplies the complete validated policy payload and the canonical `expectedUpdatedAt` token. The service repeats tenant authorization inside the MongoDB transaction, permits edits only while the version remains a draft, keeps the policy code immutable, and uses a tenant-scoped compare-and-set. Successful edits advance `updatedAt` monotonically and append `academic.calendar.policy.draft-updated` to the transactional outbox in the same transaction. Older draft records without `updatedAt` use their immutable `createdAt` value for the first compare-and-set; subsequent edits persist `updatedAt`.

Policy retirement is now implemented as a separate guarded lifecycle increment. Full registration/examination-window and holiday enforcement, and frontend policy management remain outstanding. ACA-001 remains in progress.


## Immutable policy-version pinning and calendar rule enforcement

Migration `0012` upgrades both the calendar and immutable revision-snapshot validators to accept the same optional `policyRef` shape, and adds a tenant/policy/status lookup index. Calendar creation may supply `policyId`; the API loads the tenant-scoped policy in the same transaction, requires a published version, and stores its policy ID, policy code and version in the calendar and its first immutable revision. The reference is not editable through calendar metadata or term-update payloads.

For pinned calendars, draft metadata updates, term replacements and publication revalidate the pinned policy version: policy publication state, timezone, effective period, local academic-year boundary, term count, term duration and inter-term gaps calculated in institutional local calendar days. These checks run inside the calendar transaction before the state write. Existing unpinned calendars remain readable and retain their prior lifecycle behavior; policy selection is optional during this compatibility increment.

Registration/examination window lengths and holiday definitions are stored in the policy but are not yet enforced against downstream registration, assessment or timetable workflows. Actual replica-set concurrent publication/rollback acceptance and frontend policy management remain outstanding. The 91-module accounting is unchanged.


## Transactional policy audit evidence — implementation increment

Migration `0013` creates the strict tenant-owned `academic_calendar_policy_audit` collection with bounded policy identity, version, action, actor and occurrence-time fields. The service appends audit records for draft creation, draft editing and publication using the same MongoDB session as the policy mutation and transactional outbox event. Draft edits include the prior and resulting update timestamps. The application service exposes no update/delete operation for these records; production database credentials and operational roles must still enforce insert-only access to the audit collection.

The audit records are tenant-scoped through the trusted tenant repository and are written atomically with the corresponding state change. A transaction failure therefore rolls back policy state, outbox event and audit evidence together. The migration adds tenant/policy history and policy-version/action indexes. The follow-on audit-history read API is now delivered separately. Policy retirement is now delivered; live replica-set audit rollback acceptance and the remaining downstream policy enforcement are still outstanding.


## Policy audit history API — read-only increment

The tenant-scoped audit history is exposed at `GET /academic/calendar-policies/:policyId/audit` behind the dedicated `academic.calendar.policy.audit.read` permission. Results are bounded to 1–100 records and sorted by occurrence time and immutable record ID in descending order. Pagination uses a paired canonical ISO `before` timestamp and `beforeId` cursor so records sharing a timestamp are not skipped. The service verifies the policy belongs to the active tenant before returning history; the tenant-scoped repository also injects the trusted tenant predicate. The endpoint exposes no audit mutation operation.


## Guarded institutional policy retirement — implementation increment

Published policy versions can be retired through `POST /academic/calendar-policies/:policyId/retire`. The request requires the dedicated `academic.calendar.policy.retire` permission, a non-empty governance reason (10–500 characters) and the canonical `expectedUpdatedAt` version. The service rechecks authorization inside the MongoDB transaction, uses a tenant-scoped compare-and-set, advances the shared tenant/policy-code guard, appends a reason-bearing audit record and writes `academic.calendar.policy.retired` to the transactional outbox in the same transaction. Migration `0014` extends the strict audit validator and requires a reason whenever the action is `retired`.

Retirement prevents a policy version from being newly pinned to a calendar. New calendar pinning and retirement both advance the same tenant/policy-code guard, serializing the competing operations. Existing calendars retain their immutable policy ID/code/version reference and may continue policy validation against that retired version; this avoids silently invalidating already-governed calendars. Policy retirement does not rewrite or delete historical policies or calendar snapshots.

The current increment has service/migration tests but does not yet claim live replica-set race/rollback acceptance. Production database role enforcement for insert-only audit writes, policy audit export/retention, and frontend retirement controls remain outstanding.


## Guarded academic-term cancellation and dependency lifecycle — merged implementation (PR #143)

A published calendar's scheduled term can be cancelled through `PATCH /academic/calendars/:calendarId/terms/:termCode/cancel`. The caller must hold `academic.calendar.term.cancel`, supply a canonical `expectedUpdatedAt` token and provide a governance reason of 10–500 characters. Cancellation is not available for active or completed terms, and only applies while the parent calendar is published.

Before cancellation, the service advances a tenant/calendar/term dependency guard and checks for active dependency records. A term with an active timetable, course-offering, enrolment, attendance, assessment or finance dependency is rejected. Successful cancellation uses tenant-scoped optimistic compare-and-set, writes `academic.calendar.term.cancelled` to the transactional outbox and appends an immutable revision containing the reason and cancelled snapshot in the same MongoDB transaction.

The dependency lifecycle is exposed through:
- `POST /academic/calendars/:calendarId/terms/:termCode/dependencies` — register a typed dependency using `academic.calendar.term.dependency.manage`.
- `PATCH /academic/calendars/:calendarId/terms/:termCode/dependencies/:dependencyId/release` — release a dependency with a bounded reason using the same permission.

The HTTP dependency registry and the internal cross-domain `AcademicTermDependencyService` both advance the same tenant/calendar/term guard during registration and release; cancellation advances that guard as well. All entry points therefore serialize these operations inside their caller MongoDB transactions, preventing a downstream module from bypassing the cancellation race protection. Migration `0015` extends the calendar/revision validators for cancelled terms and reasoned cancellation history, and creates strict tenant-scoped dependency and guard collections with indexes. PR #143 is merged into `main` as `551680dc485b0cc1b15d8b7f5ed760b78b5daf40`; all five exact-head checks passed.

This increment supplies the governed dependency registry and API; it does not yet claim that the timetable, course-offering, enrolment, attendance, assessment and finance modules have all been integrated to register their records automatically. Live replica-set race/rollback acceptance, downstream adapter integration, cancellation compensation/rollback workflows, policy registration/examination-window and holiday enforcement, and frontend dependency/cancellation management remain outstanding. ACA-001 remains in progress; module accounting is unchanged.


## Guarded historical draft revision restore — merged implementation (PR #145)

A historical calendar snapshot can be restored through `POST /academic/calendars/:calendarId/revisions/restore`. The caller must hold `academic.calendar.revision.restore` and provide the source revision ID, the current canonical `expectedUpdatedAt` token, and a 10–500 character governance reason.

Restore is deliberately restricted to draft calendars and source revisions whose snapshots are also drafts with scheduled-only terms. Published calendars, calendars with activated/completed/cancelled terms, invalid or cross-calendar snapshots, stale concurrency tokens, and calendars with active downstream dependency records are rejected. The service validates the restored academic-year identity, dates, timezone, term structure and any immutable policy pin again before writing.

The service changes only restorable draft content; it preserves the calendar ID, tenant, creation attribution and lifecycle status. It never edits or deletes the selected historical revision. Instead it uses tenant-scoped compare-and-set to apply the selected content, writes `academic.calendar.revision.restored` to the transactional outbox, and appends a new `revision-restored` snapshot with the source revision reference and reason in the same MongoDB transaction. Migration `0016` extends the strict revision validator to require a bounded reason for this new action. PR #145 is merged into `main` as `e4d9cebdad849ef6429af88ae375cf198d295977`; all five exact-head checks passed.

This implementation does not restore published/archived lifecycle states, and it does not compensate or reverse downstream business records. Live replica-set rollback/race acceptance, automatic dependency adapters across downstream modules, policy registration/examination-window/holiday enforcement and frontend restore controls remain outstanding. ACA-001 remains in progress; the 91-module accounting is unchanged.


## Shared guard enforcement for internal dependency writers

PR #147 merged this hardening into `main` as `d98e31b5d725c0a0d41e3e8887cf846ae77ec35b`. The internal `AcademicTermDependencyService` is used by downstream domains to register/release timetable, course-offering, enrolment, attendance, assessment and finance dependencies inside their existing transactions. It advances the exact same tenant/calendar/term guard as the calendar HTTP registry and cancellation workflow. This closes the alternate-writer path that could otherwise have registered a dependency without contending on the cancellation serialization document. A real MongoDB replica-set race test verifies that either registration commits and cancellation is blocked, or cancellation commits and registration is rejected; a cancelled term cannot retain an active dependency.


## Policy-governed registration, examination and holiday constraints — merged implementation (PR #149)

Academic terms now accept optional paired `registrationStartDate`/`registrationEndDate` and `examinationStartDate`/`examinationEndDate` fields. The generic calendar validator requires each supplied window to contain both endpoints, keeps registration no later than the term start, and requires examinations to begin no earlier than the term end.

When a calendar is pinned to an institutional policy, calendar creation, draft metadata/term edits, publication and guarded revision restore revalidate these windows against the immutable policy version:
- `registrationWindowDays` and `examinationWindowDays` are maximum inclusive local-calendar-day lengths. A value of zero disables that window type.
- Each supplied window must remain within the policy effective period.
- Registration and examination windows cannot overlap an institutional holiday.
- Calendar start/end boundaries and each term's start/end boundaries cannot fall on an institutional holiday. Terms may span holidays; this does not imply that every day inside a term is an instructional day.
- All day calculations use the pinned policy timezone, avoiding UTC/DST boundary errors.

Migration `0017` adds optional BSON date fields to strict calendar and immutable revision-snapshot validators. The restore workflow preserves these window fields and revalidates them before applying a historical draft snapshot. PR #149 is merged into `main` as `5df92f8c3de4586594823c3688d2edc06098999d`; all five exact-head checks passed.

Frontend editing of these new window fields, integration with actual registration/examination scheduling modules, live replica-set policy race/rollback acceptance and broader downstream holiday-aware workflows remain outstanding. ACA-001 remains in progress; module accounting is unchanged.

## Frontend policy pinning and term windows

The academic-calendar workspace now loads published policy versions for the active tenant and offers an optional immutable policy pin during draft calendar creation. Calendar records display the pinned policy code/version. Draft term creation and editing expose paired registration and examination window dates, and the calendar view displays configured windows. The frontend submits only complete date pairs; the backend remains authoritative for all policy effective-period, maximum-window, timezone and holiday rules.

Policy authoring/publication/retirement/audit administration, cancellation and dependency management, guarded revision-restore controls, actual registration/examination scheduling integration and downstream dependency adapters remain incomplete in the UI or domain integrations. This frontend increment does not change ACA-001 status or module accounting.


## Policy retirement HTTP route exposure — merged PR #153

A repository API-surface audit found that policy retirement existed in the transactional service and module contract but was not reachable through the HTTP controller. PR #153 exposes `POST /academic/calendar-policies/:policyId/retire`, protected by `academic.calendar.policy.retire`, and delegates the reason and canonical `expectedUpdatedAt` token to the existing service transaction. The service retains tenant-scoped compare-and-set, shared policy-code serialization guard, reason-bearing audit record and transactional outbox behavior. A controller contract test verifies the route, method, permission metadata and delegation. PR #153 merged as `e857b2819526208e864861999a81f791cca38635`.

## Frontend policy pinning and term-window editing — merged PR #151

The academic-calendar workspace now loads published policies for the active tenant, allows optional immutable policy-version pinning on draft calendar creation, displays pinned policy code/version, and exposes paired registration/examination date windows on term creation and draft editing. Only complete date pairs are submitted; backend policy validation remains authoritative. The UI does not yet provide policy authoring, editing, publication, retirement or audit administration, nor cancellation, dependency or revision-restore controls. PR #151 merged as `74105c525ae9a4d66ccb1a047967bfeaa65617bd`.

The remaining ACA-001 acceptance gaps are actual registration/examination scheduling integration; automatic dependency adapters for timetable, course offerings, enrolment, attendance, assessment and finance; cancellation compensation; frontend policy/audit/cancellation/dependency/restore administration; live replica-set race/rollback acceptance for policy publication/retirement, audit/outbox, and restore; production insert-only audit-role enforcement; and browser accessibility/E2E after trusted identity-provider configuration. ACA-001 remains in progress and module accounting remains 91 total, 6 in progress, 85 planned, 0 fully implemented and 0 verified.


## Policy lifecycle replica-set acceptance and HTTP request hardening — merged PRs #155–#157

PR #155 adds a live MongoDB replica-set HTTP integration test that executes the complete registered migration set and exercises tenant-scoped policy draft creation, optimistic-concurrency editing, publication, retirement and audit-history reads. It verifies foreign-tenant reads are denied and that four expected audit records and four outbox events persist with the correct tenant and actor attribution. The exact-head test suite passed and the post-merge main CI, CodeQL and repository governance checks passed.

PR #156 hardens the policy retirement controller boundary: absent, null, array or primitive request bodies return 400 Bad Request rather than throwing an unhandled TypeError. The service continues to validate the retirement reason and canonical expectedUpdatedAt token. All exact-head checks passed.

PR #157 adds a real MongoDB replica-set race between policy retirement and creation of a calendar pinned to that policy. The shared tenant/policy-code guard prevents a new pin from committing after retirement, while an already committed calendar pin remains immutable and valid. All five exact-head checks passed; post-merge main workflows are being verified.

Remaining policy/ACA-001 acceptance includes concurrent competing policy publication, audit/outbox rollback fault injection, revision-restore race/rollback, downstream registration/examination scheduling integration, automatic dependency adapters, cancellation compensation, policy/audit/cancellation/dependency/restore administration UI, production insert-only audit-role enforcement, and browser accessibility/E2E after trusted identity-provider configuration. ACA-001 remains in progress; module accounting remains unchanged.
