import { tenantRegistryMigration } from "./0001-tenant-registry";
import { outboxEventsMigration } from "./0002-transactional-outbox";
import { academicCalendarsMigration } from "./0003-academic-calendars";
import { academicOrganizationsMigration } from "./0004-academic-organizations";
import { hardenOutboxValidatorMigration } from "./0005-outbox-validator";
import { tenantMembershipsMigration } from "./0006-tenant-memberships";
import { systemWorkerSecurityMigration } from "./0007-system-worker-security";
import { tokenRevocationsMigration } from "./0008-oidc-token-revocations";
import { academicCalendarRevisionsMigration } from "./0009-academic-calendar-revisions";
import { academicCalendarPoliciesMigration } from "./0010-academic-calendar-policies";
import { academicCalendarPolicyGuardsMigration } from "./0011-academic-calendar-policy-guards";
import { academicCalendarPolicyPinningMigration } from "./0012-academic-calendar-policy-pinning";
import { academicCalendarPolicyAuditMigration } from "./0013-academic-calendar-policy-audit";
import { academicCalendarPolicyRetirementAuditMigration } from "./0014-academic-calendar-policy-retirement-audit";
import { academicCalendarTermCancellationMigration } from "./0015-academic-calendar-term-cancellation";
import { academicCalendarRevisionRestoreMigration } from "./0016-academic-calendar-revision-restore";
import { academicCalendarTermPolicyWindowsMigration } from "./0017-academic-calendar-term-policy-windows";
import { academicGradebookAssessmentsMigration } from "./0018-academic-gradebook-assessments";
import { academicCourseOfferingReferencesMigration } from "./0019-academic-course-offering-references";
import { institutionalResourceRegistryMigration } from "./0020-institutional-resource-registry";
import { enrollmentStudentIdentityLinkMigration } from "./0021-enrollment-student-identity-link";
import { academicGradebookDraftScoreEntriesMigration } from "./0022-gradebook-draft-score-entries";
import { academicGradebookModerationHistoryMigration } from "./0023-gradebook-moderation-history";
import { academicGradebookGradingSchemesMigration } from "./0024-gradebook-grading-schemes";
import { academicGradebookResultSnapshotsMigration } from "./0025-gradebook-result-snapshots";
import { academicGradebookResultReleasesMigration } from "./0026-gradebook-result-releases";
import { academicCoursesMigration } from "./0027-academic-courses";
import { academicCurriculaMigration } from "./0028-academic-curricula";
import { activeEnrollmentUniquenessMigration } from "./0029-active-enrollment-uniqueness";
import { admissionsApplicationsMigration } from "./0030-admissions-applications";
import { academicCourseOfferingCapacityMigration } from "./0031-academic-course-offering-capacity";
import { platformAdminGrantInventoryMigration } from "./0032-platform-admin-grants-and-audit";
import { platformAuditReadCursorIndexMigration } from "./0033-platform-audit-read-cursor-index";
import { platformDemoDatasetsMigration } from "./0034-platform-demo-datasets";
import { platformDemoDataApprovalsMigration } from "./0035-platform-demo-data-approvals";
import { learningAssignmentsMigration } from "./0036-learning-assignments";
import { studentIdentityLinksMigration } from "./0037-tenant-student-identity-links";
import { studentIdentityLinkGeneratedIdMigration } from "./0038-student-identity-link-generated-id";
import { tenantActivityEventsMigration } from "./0039-tenant-activity-events";
import { agentConversationsMigration } from "./0040-agent-conversations";
import { agentExecutionLeasesMigration } from "./0041-agent-execution-leases";
import { agentApprovalsMigration } from "./0042-agent-approvals";
import { agentMessageCancellationMigration } from "./0043-agent-message-cancellation";
import { agentOptInMemoryMigration } from "./0044-agent-opt-in-memory";
import { agentApprovalRequesterIndexMigration } from "./0045-agent-approval-requester-index";
import { admissionsIntakeTimelineIndexMigration } from "./0046-admissions-intake-timeline-index";
import { agentExecutionCheckpointsMigration } from "./0047-agent-execution-checkpoints";
import { agentStreamingPartialResponseMigration } from "./0048-agent-streaming-partial-response";
import { agentUsageMeteringMigration } from "./0049-agent-usage-metering";
import { platformHostingGrantPermissionMigration } from "./0050-platform-hosting-grant-permission";
import { tenantNotificationsMigration } from "./0051-tenant-notifications";
import { academicTimetablesMigration } from "./0052-academic-timetables";
import { communicationPreferencesMigration } from "./0053-communication-preferences";
import { libraryCatalogMigration } from "./0054-library-catalog";
import { tenantStudentProfilesMigration } from "./0055-tenant-student-profiles";
import { tenantAnnouncementsMigration } from "./0056-tenant-announcements";
import { tenantStaffProfilesMigration } from "./0057-tenant-staff-profiles";
import { platformConfigurationRegistryMigration } from "./0058-platform-configuration-registry";
import { learningAttendanceMigration } from "./0059-learning-attendance";
import { learningAttendanceCorrectionLedgerMigration } from "./0060-learning-attendance-correction-ledger";
import { macDeploymentOperationsMigration } from "./0061-mac-deployment-operations";
import { platformHostingProviderRegistryMigration } from "./0062-platform-hosting-provider-registry";
import { platformHostingProviderDraftLifecycleMigration } from "./0063-platform-hosting-provider-draft-lifecycle";
import { tenantAudienceSegmentsMigration } from "./0064-tenant-audience-segments";
import { libraryDigitalResourcesMigration } from "./0065-library-digital-resources";
import { academicGradebookScoreHistoryMigration } from "./0066-gradebook-score-history";
import { platformConfigurationJsonValueMigration } from "./0067-platform-configuration-json-values";
import { financeFeeSchedulesMigration } from "./0068-finance-fee-schedules";
import { financeStudentLedgersMigration } from "./0069-finance-student-ledgers";
import { agentProductProfilesMigration } from "./0070-agent-product-profiles";
import { agentApprovalExecutionMigration } from "./0071-agent-approval-execution";
import { UlmsMigration } from "./migration.types";

export const ULMS_MIGRATIONS: readonly UlmsMigration[] = [
  tenantRegistryMigration, outboxEventsMigration, academicCalendarsMigration, academicOrganizationsMigration,
  hardenOutboxValidatorMigration, tenantMembershipsMigration, systemWorkerSecurityMigration, tokenRevocationsMigration,
  academicCalendarRevisionsMigration, academicCalendarPoliciesMigration, academicCalendarPolicyGuardsMigration,
  academicCalendarPolicyPinningMigration, academicCalendarPolicyAuditMigration, academicCalendarPolicyRetirementAuditMigration,
  academicCalendarTermCancellationMigration, academicCalendarRevisionRestoreMigration, academicCalendarTermPolicyWindowsMigration,
  academicGradebookAssessmentsMigration, academicCourseOfferingReferencesMigration, institutionalResourceRegistryMigration,
  enrollmentStudentIdentityLinkMigration, academicGradebookDraftScoreEntriesMigration, academicGradebookModerationHistoryMigration,
  academicGradebookGradingSchemesMigration, academicGradebookResultSnapshotsMigration, academicGradebookResultReleasesMigration,
  academicCoursesMigration, academicCurriculaMigration, activeEnrollmentUniquenessMigration, admissionsApplicationsMigration,
  academicCourseOfferingCapacityMigration, platformAdminGrantInventoryMigration, platformAuditReadCursorIndexMigration,
  platformDemoDatasetsMigration, platformDemoDataApprovalsMigration, learningAssignmentsMigration, studentIdentityLinksMigration,
  studentIdentityLinkGeneratedIdMigration, tenantActivityEventsMigration, agentConversationsMigration, agentExecutionLeasesMigration,
  agentApprovalsMigration, agentMessageCancellationMigration, agentOptInMemoryMigration, agentApprovalRequesterIndexMigration,
  admissionsIntakeTimelineIndexMigration, agentExecutionCheckpointsMigration, agentStreamingPartialResponseMigration,
  agentUsageMeteringMigration, platformHostingGrantPermissionMigration, tenantNotificationsMigration, academicTimetablesMigration, communicationPreferencesMigration, libraryCatalogMigration, tenantStudentProfilesMigration, tenantAnnouncementsMigration, tenantStaffProfilesMigration, platformConfigurationRegistryMigration, learningAttendanceMigration, learningAttendanceCorrectionLedgerMigration, macDeploymentOperationsMigration, platformHostingProviderRegistryMigration, platformHostingProviderDraftLifecycleMigration, tenantAudienceSegmentsMigration, libraryDigitalResourcesMigration,
  academicGradebookScoreHistoryMigration, platformConfigurationJsonValueMigration, financeFeeSchedulesMigration, financeStudentLedgersMigration, agentProductProfilesMigration, agentApprovalExecutionMigration
];
