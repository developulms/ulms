import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { isAssessmentList, isAssessmentOpenResult, isAssessmentMutationResult, isCourseOfferingList, isEnrollmentRoster, isEnrollmentIdentityProjection, isAssessmentEntryList, isSavedScoreEntry, isModerationHistoryList, isGradebookScoreHistoryList, type Assessment, type CourseOfferingOption, type EnrollmentRosterEntry, type EnrollmentIdentityEntry, type GradebookScoreEntry, type GradebookModerationHistoryEntry, type GradebookScoreHistoryEntry } from "./gradebook-contract.mjs";
import { buildGradeAssessmentPayload } from "./gradebook-assessment-input.mjs";
import { buildGradebookScorePayload } from "./gradebook-score-input.mjs";
import { filterGradebookAssessments, type AssessmentStatusFilter } from "./gradebook-register-filter.mjs";
import { GRADEBOOK_TABS, getNextGradebookTabIndex, type GradebookTabId } from "./gradebook-tabs.mjs";
import { isCourseResults, type CourseResults } from "./gradebook-results-contract.mjs";
import { isGradingScheme, isGradingSchemeList, isGradingSchemeLifecycleResult, type GradeScheme } from "./gradebook-schemes-contract.mjs";
import { isCourseResultSnapshot, isCourseResultSnapshotList, type CourseResultSnapshot } from "./gradebook-snapshots-contract.mjs";
import { isCourseResultReleaseEvent, isCourseResultReleaseHistory, isReleasedCourseResults, type CourseResultReleaseEvent, type CourseResultReleaseDecision, type ReleasedCourseResults } from "./gradebook-releases-contract.mjs";
import { isOfferingStudentAccountLinkList, isStudentIdentityLinkMutation, type OfferingStudentAccountLink } from "./student-identity-link-contract.mjs";

type ApiRequest = <T>(path: string, init?: RequestInit) => Promise<T>;

export default function GradebookWorkspace({ request }: { request: ApiRequest }) {
  const loadSequence = useRef(0);
  const assessmentSubmissionSequence = useRef(0);
  const assessmentActionSequence = useRef(0);
  const moderationHistoryLoadSequence = useRef(0);
  const offeringLoadSequence = useRef(0);
  const rosterLoadSequence = useRef(0);
  const identityLoadSequence = useRef(0);
  const scoreLoadSequence = useRef(0);
  const scoreHistoryLoadSequence = useRef(0);
  const scoreHistoryLoadSequence = useRef(0);
  const resultsLoadSequence = useRef(0);
  const schemesLoadSequence = useRef(0);
  const schemeMutationSequence = useRef(0);
  const snapshotLoadSequence = useRef(0);
  const snapshotMutationSequence = useRef(0);
  const releaseLoadSequence = useRef(0);
  const releaseHistoryLoadSequence = useRef(0);
  const releaseMutationSequence = useRef(0);
  const accountLinkLoadSequence = useRef(0);
  const accountLinkMutationSequence = useRef(0);
  const pendingReleaseIntentRef = useRef<{ courseOfferingId: string; snapshotId: string; decision: CourseResultReleaseDecision; reason: string; idempotencyKey: string } | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [activeTab, setActiveTab] = useState<GradebookTabId>("assessments");
  const [offeringId, setOfferingId] = useState("");
  const [offerings, setOfferings] = useState<CourseOfferingOption[]>([]);
  const [offeringsLoading, setOfferingsLoading] = useState(true);
  const [offeringsMessage, setOfferingsMessage] = useState("");
  const [loadedOffering, setLoadedOffering] = useState("");
  const [items, setItems] = useState<Assessment[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [maxScore, setMaxScore] = useState("100");
  const [weight, setWeight] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [assessmentQuery, setAssessmentQuery] = useState("");
  const [assessmentStatus, setAssessmentStatus] = useState<AssessmentStatusFilter>("all");
  const [rosterItems, setRosterItems] = useState<EnrollmentRosterEntry[]>([]);
  const [rosterLoadedOffering, setRosterLoadedOffering] = useState("");
  const [rosterLoading, setRosterLoading] = useState(false);
  const [rosterMessage, setRosterMessage] = useState("");
  const [identityItems, setIdentityItems] = useState<EnrollmentIdentityEntry[]>([]);
  const [identityLoadedOffering, setIdentityLoadedOffering] = useState("");
  const [identityLoading, setIdentityLoading] = useState(false);
  const [identityMessage, setIdentityMessage] = useState("");
  const [accountLinkItems, setAccountLinkItems] = useState<OfferingStudentAccountLink[]>([]);
  const [accountLinksLoadedOffering, setAccountLinksLoadedOffering] = useState("");
  const [accountLinksLoading, setAccountLinksLoading] = useState(false);
  const [accountLinksMessage, setAccountLinksMessage] = useState("");
  const [identityLinkAction, setIdentityLinkAction] = useState<{ kind: "link" | "revoke"; studentResourceId: string; displayName: string; subjectId: string } | null>(null);
  const [identityLinkSubjectId, setIdentityLinkSubjectId] = useState("");
  const [identityLinkReason, setIdentityLinkReason] = useState("");
  const [identityLinkSaving, setIdentityLinkSaving] = useState(false);
  const [selectedScoreAssessmentId, setSelectedScoreAssessmentId] = useState("");
  const [scoreItems, setScoreItems] = useState<GradebookScoreEntry[]>([]);
  const [scoreMaxScore, setScoreMaxScore] = useState(0);
  const [scoreLoadedOffering, setScoreLoadedOffering] = useState("");
  const [scoreLoadedAssessment, setScoreLoadedAssessment] = useState("");
  const [scoreLoading, setScoreLoading] = useState(false);
  const [scoreSavingEnrollmentId, setScoreSavingEnrollmentId] = useState("");
  const [scoreMessage, setScoreMessage] = useState("");
  const [scoreDrafts, setScoreDrafts] = useState<Record<string, string>>({});
  const [scoreHistory, setScoreHistory] = useState<Record<string, GradebookScoreHistoryEntry[]>>({});
  const [scoreHistoryExpandedEnrollmentId, setScoreHistoryExpandedEnrollmentId] = useState("");
  const [scoreHistoryLoadingEnrollmentId, setScoreHistoryLoadingEnrollmentId] = useState("");
  const [scoreHistoryMessage, setScoreHistoryMessage] = useState("");
  const [scoreHistory, setScoreHistory] = useState<Record<string, GradebookScoreHistoryEntry[]>>({});
  const [scoreHistoryExpandedId, setScoreHistoryExpandedId] = useState("");
  const [scoreHistoryLoadingId, setScoreHistoryLoadingId] = useState("");
  const [scoreHistoryMessage, setScoreHistoryMessage] = useState("");
  const [moderationNotes, setModerationNotes] = useState<Record<string, string>>({});
  const [moderationMessage, setModerationMessage] = useState("");
  const [moderationSavingId, setModerationSavingId] = useState("");
  const [moderationHistory, setModerationHistory] = useState<Record<string, GradebookModerationHistoryEntry[]>>({});
  const [moderationHistoryExpandedId, setModerationHistoryExpandedId] = useState("");
  const [moderationHistoryLoadingId, setModerationHistoryLoadingId] = useState("");
  const [courseResults, setCourseResults] = useState<CourseResults | null>(null);
  const [resultsLoadedOffering, setResultsLoadedOffering] = useState("");
  const [resultsLoading, setResultsLoading] = useState(false);
  const [resultsMessage, setResultsMessage] = useState("");
  const [gradingSchemes, setGradingSchemes] = useState<GradeScheme[]>([]);
  const [schemesLoading, setSchemesLoading] = useState(false);
  const [schemesSaving, setSchemesSaving] = useState(false);
  const [schemesMessage, setSchemesMessage] = useState("");
  const [gradingSchemeName, setGradingSchemeName] = useState("");
  const [gradeBandsJson, setGradeBandsJson] = useState("[]");
  const [resultSnapshots, setResultSnapshots] = useState<CourseResultSnapshot[]>([]);
  const [snapshotsLoadedOffering, setSnapshotsLoadedOffering] = useState("");
  const [snapshotsLoading, setSnapshotsLoading] = useState(false);
  const [snapshotSaving, setSnapshotSaving] = useState(false);
  const [snapshotsMessage, setSnapshotsMessage] = useState("");
  const [snapshotsHasMore, setSnapshotsHasMore] = useState(false);
  const [snapshotsNextCursor, setSnapshotsNextCursor] = useState<string | null>(null);
  const [releasedCourseResults, setReleasedCourseResults] = useState<ReleasedCourseResults | null>(null);
  const [releaseStateLoadedOffering, setReleaseStateLoadedOffering] = useState("");
  const [releaseHistory, setReleaseHistory] = useState<CourseResultReleaseEvent[]>([]);
  const [releaseHistoryLoadedOffering, setReleaseHistoryLoadedOffering] = useState("");
  const [releaseHistoryHasMore, setReleaseHistoryHasMore] = useState(false);
  const [releaseHistoryNextCursor, setReleaseHistoryNextCursor] = useState<string | null>(null);
  const [releaseLoading, setReleaseLoading] = useState(false);
  const [releaseSaving, setReleaseSaving] = useState(false);
  const [releaseMessage, setReleaseMessage] = useState("");
  const [releaseAction, setReleaseAction] = useState<{ snapshot: CourseResultSnapshot; decision: CourseResultReleaseDecision } | null>(null);
  const [releaseReason, setReleaseReason] = useState("");

  const totalWeight = items.reduce((sum, item) => sum + item.weightPercentage, 0);
  const remainingWeight = Math.max(0, 100 - totalWeight);
  const canOpen = Math.abs(totalWeight - 100) <= 0.000001 && items.some(item => item.status === "draft");
  const definitionsLocked = items.some(item => item.status !== "draft");

  const visibleAssessments = filterGradebookAssessments(items, assessmentQuery, assessmentStatus);
  const rosterDisplayItems = identityLoadedOffering === loadedOffering
    ? identityItems
    : rosterLoadedOffering === loadedOffering
      ? rosterItems.map(item => ({ enrollmentId: item.enrollmentId, student: null }))
      : accountLinksLoadedOffering === loadedOffering
        ? accountLinkItems.map(item => ({ enrollmentId: item.enrollmentId, student: null }))
        : [];

  async function loadOfferings() {
    const sequence = ++offeringLoadSequence.current;
    setOfferingsLoading(true);
    setOfferingsMessage("");
    try {
      const result: unknown = await request<unknown>("/academic/gradebook/offerings");
      if (sequence !== offeringLoadSequence.current) return;
      if (!isCourseOfferingList(result)) throw new Error("INVALID_RESPONSE");
      setOfferings(result.items);
      if (offeringId && !result.items.some(item => item.courseOfferingId === offeringId)) {
        selectOffering("");
      }
    } catch (error) {
      if (sequence !== offeringLoadSequence.current) return;
      setOfferings([]);
      // A failed refresh cannot leave a previously selected offering's gradebook actionable.
      if (offeringId) selectOffering("");
      setOfferingsMessage(error instanceof Error && error.message === "AUTH"
        ? "You do not have permission to view active course offerings."
        : error instanceof Error && error.message === "INVALID_RESPONSE"
          ? "The course-offering service returned an invalid response. No offering choices were displayed."
          : "Active course offerings could not be loaded. Check your session and try again.");
    } finally {
      if (sequence === offeringLoadSequence.current) setOfferingsLoading(false);
    }
  }

  useEffect(() => {
    const invalidatePendingWork = () => {
      offeringLoadSequence.current += 1;
      loadSequence.current += 1;
      assessmentSubmissionSequence.current += 1;
      assessmentActionSequence.current += 1;
      moderationHistoryLoadSequence.current += 1;
      rosterLoadSequence.current += 1;
      identityLoadSequence.current += 1;
      scoreLoadSequence.current += 1;
      resultsLoadSequence.current += 1;
      schemesLoadSequence.current += 1;
      schemeMutationSequence.current += 1;
      snapshotLoadSequence.current += 1;
      snapshotMutationSequence.current += 1;
      releaseLoadSequence.current += 1;
      releaseHistoryLoadSequence.current += 1;
      releaseMutationSequence.current += 1;
      accountLinkLoadSequence.current += 1;
      accountLinkMutationSequence.current += 1;
      pendingReleaseIntentRef.current = null;
    };
    const handleTenantChange = () => {
      invalidatePendingWork();
      selectOffering("");
      setOfferings([]);
      setOfferingsLoading(true);
      setOfferingsMessage("Institution changed. Reloading course offerings for the active institution.");
      void loadOfferings();
    };
    const handleSessionExpired = () => {
      invalidatePendingWork();
      selectOffering("");
      setOfferings([]);
      setOfferingsLoading(false);
      setOfferingsMessage("Your session has expired. Sign in again to access gradebook records.");
    };
    window.addEventListener("ulms:tenant-context-changed", handleTenantChange);
    window.addEventListener("ulms:session-expired", handleSessionExpired);
    void loadOfferings();
    return () => {
      invalidatePendingWork();
      window.removeEventListener("ulms:tenant-context-changed", handleTenantChange);
      window.removeEventListener("ulms:session-expired", handleSessionExpired);
    };
  }, []);

  function selectOffering(nextOfferingId: string) {
    if (nextOfferingId !== offeringId) {
      loadSequence.current += 1;
      assessmentSubmissionSequence.current += 1;
      assessmentActionSequence.current += 1;
      moderationHistoryLoadSequence.current += 1;
      setSaving(false);
      setLoading(false);
      setItems([]);
      rosterLoadSequence.current += 1;
      setRosterItems([]);
      setRosterLoadedOffering("");
      setRosterLoading(false);
      setRosterMessage("");
      identityLoadSequence.current += 1;
      setIdentityItems([]);
      setIdentityLoadedOffering("");
      setIdentityLoading(false);
      setIdentityMessage("");
      accountLinkLoadSequence.current += 1;
      accountLinkMutationSequence.current += 1;
      setAccountLinkItems([]);
      setAccountLinksLoadedOffering("");
      setAccountLinksLoading(false);
      setAccountLinksMessage("");
      setIdentityLinkAction(null);
      setIdentityLinkSubjectId("");
      setIdentityLinkReason("");
      setIdentityLinkSaving(false);
      scoreLoadSequence.current += 1;
      resultsLoadSequence.current += 1;
      schemesLoadSequence.current += 1;
      schemeMutationSequence.current += 1;
      snapshotLoadSequence.current += 1;
      snapshotMutationSequence.current += 1;
      releaseLoadSequence.current += 1;
      releaseHistoryLoadSequence.current += 1;
      releaseMutationSequence.current += 1;
      pendingReleaseIntentRef.current = null;
      setReleasedCourseResults(null);
      setReleaseStateLoadedOffering("");
      setReleaseHistory([]);
      setReleaseHistoryLoadedOffering("");
      setReleaseHistoryHasMore(false);
      setReleaseHistoryNextCursor(null);
      setReleaseLoading(false);
      setReleaseSaving(false);
      setReleaseMessage("");
      setReleaseAction(null);
      setReleaseReason("");
      setResultSnapshots([]);
      setSnapshotsLoadedOffering("");
      setSnapshotsLoading(false);
      setSnapshotSaving(false);
      setSnapshotsMessage("");
      setSnapshotsHasMore(false);
      setSnapshotsNextCursor(null);
      setGradingSchemes([]);
      setSchemesLoading(false);
      setSchemesSaving(false);
      setSchemesMessage("");
      setGradingSchemeName("");
      setCourseResults(null);
      setResultsLoadedOffering("");
      setResultsLoading(false);
      setResultsMessage("");
      setSelectedScoreAssessmentId("");
      setScoreItems([]);
      setScoreMaxScore(0);
      setScoreLoadedOffering("");
      setScoreLoadedAssessment("");
      setScoreLoading(false);
      setScoreSavingEnrollmentId("");
      setScoreMessage("");
      setScoreDrafts({});
      setActiveTab("assessments");
      setLoadedOffering("");
      setName("");
      setDescription("");
      setMaxScore("100");
      setWeight("");
      setDueAt("");
      setAssessmentQuery("");
      setAssessmentStatus("all");
      setModerationNotes({});
      setModerationMessage("");
      setModerationSavingId("");
      setModerationHistory({});
      setModerationHistoryExpandedId("");
      setModerationHistoryLoadingId("");
      setMessage("");
    }
    setOfferingId(nextOfferingId);
  }

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) {
    const nextIndex = getNextGradebookTabIndex(currentIndex, event.key);
    if (nextIndex === null) return;
    event.preventDefault();
    setActiveTab(GRADEBOOK_TABS[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  }


  async function loadGradingSchemes(id = loadedOffering): Promise<boolean> {
    const normalized = id.trim();
    if (!normalized) {
      setSchemesMessage("Load an active course offering before viewing grading schemes.");
      return false;
    }
    const sequence = ++schemesLoadSequence.current;
    setSchemesLoading(true);
    setSchemesMessage("");
    try {
      const result: unknown = await request<unknown>(
        "/academic/gradebook/offerings/" + encodeURIComponent(normalized) + "/grading-schemes"
      );
      if (sequence !== schemesLoadSequence.current) return false;
      if (!isGradingSchemeList(result, normalized)) throw new Error("INVALID_RESPONSE");
      setGradingSchemes(result.items as GradeScheme[]);
      setSchemesMessage("Loaded " + result.items.length + " immutable grading-scheme version(s). Only one version can be active per course offering.");
      return true;
    } catch (error) {
      if (sequence !== schemesLoadSequence.current) return false;
      setGradingSchemes([]);
      setSchemesMessage(error instanceof Error && error.message === "AUTH"
        ? "Your account does not have permission to read grading schemes."
        : error instanceof Error && error.message === "INVALID_RESPONSE"
          ? "The grading-scheme service returned an invalid response. No scheme versions were displayed."
          : "Grading schemes could not be loaded. Verify the course offering and try again.");
      return false;
    } finally {
      if (sequence === schemesLoadSequence.current) setSchemesLoading(false);
    }
  }

  async function createGradingScheme(event: FormEvent) {
    event.preventDefault();
    if (!loadedOffering) {
      setSchemesMessage("Load an active course offering before creating a grading scheme.");
      return;
    }
    let bands: unknown;
    try {
      bands = JSON.parse(gradeBandsJson);
    } catch {
      setSchemesMessage("Grade bands must be valid JSON.");
      return;
    }
    if (!gradingSchemeName.trim() || gradingSchemeName.trim().length > 120 ||
        !Array.isArray(bands) || bands.length < 2 || bands.length > 20 ||
        bands.some((band, index) => !band || typeof band !== "object" || Array.isArray(band) ||
          Object.keys(band).length !== 3 || typeof band.grade !== "string" || !band.grade.trim() ||
          band.grade.length > 16 || typeof band.minimumPercentage !== "number" ||
          !Number.isFinite(band.minimumPercentage) || band.minimumPercentage < 0 || band.minimumPercentage > 100 ||
          typeof band.gradePoint !== "number" || !Number.isFinite(band.gradePoint) || band.gradePoint < 0 || band.gradePoint > 10 ||
          (index > 0 && band.minimumPercentage <= bands[index - 1].minimumPercentage)) ||
        bands[0]?.minimumPercentage !== 0 || new Set(bands.map((band: { grade: string }) => band.grade.trim())).size !== bands.length) {
      setSchemesMessage("Enter a name and 2–20 grade bands with unique labels, ascending thresholds starting at 0, and grade points from 0 to 10.");
      return;
    }
    const mutation = ++schemeMutationSequence.current;
    const targetOffering = loadedOffering;
    setSchemesSaving(true);
    setSchemesMessage("");
    try {
      const result: unknown = await request<unknown>(
        "/academic/gradebook/offerings/" + encodeURIComponent(targetOffering) + "/grading-schemes",
        { method: "POST", body: JSON.stringify({ name: gradingSchemeName.trim(), bands }) }
      );
      if (mutation !== schemeMutationSequence.current) return;
      if (!isGradingScheme(result, targetOffering)) throw new Error("INVALID_RESPONSE");
      setGradingSchemeName("");
      const refreshed = await loadGradingSchemes(targetOffering);
      setSchemesMessage(refreshed
        ? "Version " + result.version + " created as immutable DRAFT. It has not been applied to results."
        : "Version " + result.version + " was created, but the scheme register could not be refreshed. Reload the register before continuing.");
    } catch (error) {
      if (mutation !== schemeMutationSequence.current) return;
      setSchemesMessage(error instanceof Error && error.message === "AUTH"
        ? "Your account does not have permission to create grading schemes."
        : error instanceof Error && error.message === "INVALID_RESPONSE"
          ? "The grading-scheme service returned an invalid created version."
          : "The grading scheme could not be created. A concurrent version change may require refreshing the register.");
    } finally {
      if (mutation === schemeMutationSequence.current) setSchemesSaving(false);
    }
  }

  async function changeGradingSchemeStatus(scheme: GradeScheme, action: "activate" | "retire") {
    if (!loadedOffering || scheme.courseOfferingId !== loadedOffering) return;
    const prompt = action === "activate"
      ? "Activate version " + scheme.version + "? Any existing active version will be retired atomically."
      : "Retire the active grading scheme? Result percentages will remain unchanged.";
    if (!window.confirm(prompt)) return;
    const mutation = ++schemeMutationSequence.current;
    const targetOffering = loadedOffering;
    setSchemesSaving(true);
    setSchemesMessage("");
    try {
      const changed: unknown = await request<unknown>(
        "/academic/gradebook/offerings/" + encodeURIComponent(targetOffering) + "/grading-schemes/" +
          encodeURIComponent(scheme.gradingSchemeId) + "/" + action,
        { method: "POST" }
      );
      const expectedStatus = action === "activate" ? "active" : "retired";
      if (!isGradingSchemeLifecycleResult(changed, targetOffering, scheme.gradingSchemeId, expectedStatus)) {
        throw new Error("INVALID_RESPONSE");
      }
      if (mutation !== schemeMutationSequence.current) return;
      const refreshed = await loadGradingSchemes(targetOffering);
      if (refreshed) setSchemesMessage(action === "activate"
        ? "Grading scheme activated; any previously active version was retired in the same transaction."
        : "Active grading scheme retired. Historical versions remain immutable.");
    } catch (error) {
      if (mutation !== schemeMutationSequence.current) return;
      setSchemesMessage(error instanceof Error && error.message === "AUTH"
        ? "Your account does not have permission to change grading-scheme status."
        : "The grading-scheme lifecycle change failed. Refresh the register before retrying.");
    } finally {
      if (mutation === schemeMutationSequence.current) setSchemesSaving(false);
    }
  }

  async function loadResultSnapshots(id = loadedOffering, cursor?: string, append = false): Promise<boolean> {
    const normalized = id.trim();
    if (!normalized) {
      setSnapshotsMessage("Load an active course offering before viewing result snapshots.");
      return false;
    }
    const sequence = ++snapshotLoadSequence.current;
    setSnapshotsLoading(true);
    setSnapshotsMessage("");
    const path = "/academic/gradebook/offerings/" + encodeURIComponent(normalized) +
      "/results/snapshots" + (cursor ? "?cursor=" + encodeURIComponent(cursor) : "");
    try {
      const result: unknown = await request<unknown>(path);
      if (sequence !== snapshotLoadSequence.current) return false;
      if (!isCourseResultSnapshotList(result, normalized)) throw new Error("INVALID_RESPONSE");
      const merged = append && snapshotsLoadedOffering === normalized
        ? [...resultSnapshots, ...result.items.filter(item => !resultSnapshots.some(existing => existing.snapshotId === item.snapshotId))]
        : result.items;
      setResultSnapshots(merged);
      setSnapshotsLoadedOffering(normalized);
      void loadCourseResultReleases(normalized);
      setSnapshotsHasMore(result.hasMore);
      setSnapshotsNextCursor(result.nextCursor);
      setSnapshotsMessage("Loaded " + merged.length + " integrity-verified immutable snapshot(s).");
      return true;
    } catch (error) {
      if (sequence !== snapshotLoadSequence.current) return false;
      if (!append) {
        setResultSnapshots([]);
        setSnapshotsLoadedOffering("");
        setSnapshotsHasMore(false);
        setSnapshotsNextCursor(null);
      }
      setSnapshotsMessage(error instanceof Error && error.message === "AUTH"
        ? "Your account does not have permission to read result snapshots."
        : error instanceof Error && error.message === "INVALID_RESPONSE"
          ? "Snapshot history returned an invalid or unverifiable response. No records were displayed."
          : "Snapshot history could not be loaded. Verify the course offering and try again.");
      return false;
    } finally {
      if (sequence === snapshotLoadSequence.current) setSnapshotsLoading(false);
    }
  }

  async function createResultSnapshot() {
    if (!loadedOffering) {
      setSnapshotsMessage("Load an active course offering before creating a result snapshot.");
      return;
    }
    const mutation = ++snapshotMutationSequence.current;
    const targetOffering = loadedOffering;
    setSnapshotSaving(true);
    setSnapshotsMessage("");
    try {
      const result: unknown = await request<unknown>(
        "/academic/gradebook/offerings/" + encodeURIComponent(targetOffering) + "/results/snapshots",
        { method: "POST" }
      );
      if (mutation !== snapshotMutationSequence.current) return;
      if (!isCourseResultSnapshot(result, targetOffering)) throw new Error("INVALID_RESPONSE");
      const loaded = await loadResultSnapshots(targetOffering);
      if (mutation !== snapshotMutationSequence.current) return;
      setSnapshotsMessage(loaded
        ? "Immutable snapshot " + result.snapshotId + " created and its SHA-256 source hash verified."
        : "Snapshot was created, but history could not be refreshed. Reload history to verify it.");
    } catch (error) {
      if (mutation !== snapshotMutationSequence.current) return;
      setSnapshotsMessage(error instanceof Error && error.message === "AUTH"
        ? "Your account does not have permission to create result snapshots."
        : error instanceof Error && error.message === "INVALID_RESPONSE"
          ? "The snapshot service returned an invalid response."
          : "The result snapshot could not be created. Confirm published assessments, active roster and result permissions.");
    } finally {
      if (mutation === snapshotMutationSequence.current) setSnapshotSaving(false);
    }
  }


  function createReleaseIdempotencyKey(): string {
    if (!globalThis.crypto?.randomUUID) throw new Error("SECURE_RANDOM_UNAVAILABLE");
    return globalThis.crypto.randomUUID();
  }

  async function loadCourseResultReleases(id = loadedOffering, cursor?: string, append = false): Promise<boolean> {
    const normalized = id.trim();
    if (!normalized) {
      setReleaseMessage("Load an active course offering before viewing institutional result releases.");
      return false;
    }
    const sequence = ++releaseLoadSequence.current;
    setReleaseLoading(true);
    setReleaseMessage("");
    try {
      const [stateResult, historyResult] = await Promise.all([
        request<unknown>("/academic/gradebook/offerings/" + encodeURIComponent(normalized) + "/results/released"),
        request<unknown>("/academic/gradebook/offerings/" + encodeURIComponent(normalized) +
          "/results/release-history" + (cursor ? "?cursor=" + encodeURIComponent(cursor) : ""))
      ]);
      if (sequence !== releaseLoadSequence.current) return false;
      if (!isReleasedCourseResults(stateResult, normalized) ||
          !isCourseResultReleaseHistory(historyResult, normalized)) throw new Error("INVALID_RESPONSE");
      setReleasedCourseResults(stateResult);
      setReleaseStateLoadedOffering(normalized);
      const merged = append && releaseHistoryLoadedOffering === normalized
        ? [...releaseHistory, ...historyResult.items.filter(item => !releaseHistory.some(existing => existing.releaseEventId === item.releaseEventId))]
        : historyResult.items;
      setReleaseHistory(merged);
      setReleaseHistoryLoadedOffering(normalized);
      setReleaseHistoryHasMore(historyResult.hasMore);
      setReleaseHistoryNextCursor(historyResult.nextCursor);
      setReleaseMessage("Verified current release state and " + merged.length + " append-only release decision event(s).");
      return true;
    } catch (error) {
      if (sequence !== releaseLoadSequence.current) return false;
      if (!append) {
        setReleasedCourseResults(null);
        setReleaseStateLoadedOffering("");
        setReleaseHistory([]);
        setReleaseHistoryLoadedOffering("");
        setReleaseHistoryHasMore(false);
        setReleaseHistoryNextCursor(null);
      }
      setReleaseMessage(error instanceof Error && error.message === "AUTH"
        ? "Your account does not have permission to review institutional result releases."
        : error instanceof Error && error.message === "INVALID_RESPONSE"
          ? "The release state or event history failed response-integrity validation."
          : error instanceof Error ? error.message : "Institutional result release history could not be loaded.");
      return false;
    } finally {
      if (sequence === releaseLoadSequence.current) setReleaseLoading(false);
    }
  }

  async function submitReleaseAction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!releaseAction || !loadedOffering || releaseReason.trim().length < 5 || releaseReason.trim().length > 2000) return;
    const mutation = ++releaseMutationSequence.current;
    const targetOffering = loadedOffering;
    const intent = pendingReleaseIntentRef.current;
    if (!intent || intent.courseOfferingId !== targetOffering ||
        intent.snapshotId !== releaseAction.snapshot.snapshotId || intent.decision !== releaseAction.decision) {
      setReleaseMessage("The release confirmation expired. Reopen the action and confirm again.");
      return;
    }
    setReleaseSaving(true);
    setReleaseMessage("");
    try {
      const suffix = releaseAction.decision === "RELEASE" ? "release"
        : releaseAction.decision === "SUPERSEDE" ? "supersede" : "revoke";
      const result: unknown = await request<unknown>(
        "/academic/gradebook/offerings/" + encodeURIComponent(targetOffering) +
        "/results/snapshots/" + encodeURIComponent(releaseAction.snapshot.snapshotId) + "/" + suffix,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ reason: releaseReason.trim(), idempotencyKey: intent.idempotencyKey })
        }
      );
      if (mutation !== releaseMutationSequence.current) return;
      if (!isCourseResultReleaseEvent(result, targetOffering, releaseAction.snapshot.snapshotId) ||
          result.eventType !== releaseAction.decision) throw new Error("INVALID_RESPONSE");
      setReleaseAction(null);
      setReleaseReason("");
      pendingReleaseIntentRef.current = null;
      const loaded = await loadCourseResultReleases(targetOffering);
      if (mutation !== releaseMutationSequence.current) return;
      setReleaseMessage(loaded
        ? "Institutional result " + releaseAction.decision.toLowerCase() + " decision committed and verified in the append-only history."
        : "The release decision was accepted, but current state/history could not be refreshed. Reload before taking another action.");
    } catch (error) {
      if (mutation !== releaseMutationSequence.current) return;
      setReleaseMessage(error instanceof Error && error.message === "AUTH"
        ? "Your account does not have permission to make this institutional result-release decision."
        : error instanceof Error && error.message === "INVALID_RESPONSE"
          ? "The release decision response failed integrity validation. Reload state before retrying."
          : error instanceof Error ? error.message : "The result-release decision failed. Retry with the same idempotency key.");
    } finally {
      if (mutation === releaseMutationSequence.current) setReleaseSaving(false);
    }
  }

  function beginReleaseAction(snapshot: CourseResultSnapshot, decision: CourseResultReleaseDecision) {
    if (!loadedOffering || releaseStateLoadedOffering !== loadedOffering) {
      setReleaseMessage("Load and verify the current release state before changing institutional results.");
      return;
    }
    if (releasedCourseResults?.status === "RELEASED" && decision === "RELEASE") {
      setReleaseMessage("An official release already exists. Use Supersede to publish a corrected snapshot.");
      return;
    }
    if (decision === "SUPERSEDE" && releasedCourseResults?.status !== "RELEASED") {
      setReleaseMessage("Supersede is available only while an official release is active.");
      return;
    }
    if (decision === "REVOKE" &&
        (releasedCourseResults?.status !== "RELEASED" ||
         releasedCourseResults.snapshot?.snapshotId !== snapshot.snapshotId)) {
      setReleaseMessage("Revocation must target the exact currently released snapshot.");
      return;
    }
    try {
      pendingReleaseIntentRef.current = {
        courseOfferingId: loadedOffering,
        snapshotId: snapshot.snapshotId,
        decision,
        reason: "",
        idempotencyKey: createReleaseIdempotencyKey()
      };
      setReleaseAction({ snapshot, decision });
      setReleaseReason("");
      setReleaseMessage("");
    } catch {
      setReleaseMessage("This browser cannot generate a secure idempotency key. Update the browser before making release decisions.");
    }
  }

  async function loadCourseResults(id = loadedOffering): Promise<boolean> {
    const normalized = id.trim();
    if (!normalized) {
      setResultsMessage("Load an active course offering before calculating results.");
      return false;
    }
    const sequence = ++resultsLoadSequence.current;
    setResultsLoading(true);
    setResultsMessage("");
    try {
      const result: unknown = await request<unknown>(
        "/academic/gradebook/offerings/" + encodeURIComponent(normalized) + "/results"
      );
      if (sequence !== resultsLoadSequence.current) return false;
      if (!isCourseResults(result, normalized)) throw new Error("INVALID_RESPONSE");
      setCourseResults(result);
      setResultsLoadedOffering(normalized);
      setResultsMessage("Weighted results calculated from published assessments and the current active enrollment roster." + (result.gradingScheme ? " Mapped with " + result.gradingScheme.name + " version " + result.gradingScheme.version + "." : " No active grading scheme; percentages only."));
      return true;
    } catch (error) {
      if (sequence !== resultsLoadSequence.current) return false;
      setCourseResults(null);
      setResultsLoadedOffering("");
      setResultsMessage(error instanceof Error && error.message === "AUTH"
        ? "Your account does not have permission to calculate course results."
        : error instanceof Error && error.message === "INVALID_RESPONSE"
          ? "The results service returned an invalid response. No result rows were displayed."
          : "Course results are not available. Verify that published assessment weights total 100% and every active enrollment has a valid published score.");
      return false;
    } finally {
      if (sequence === resultsLoadSequence.current) setResultsLoading(false);
    }
  }

  async function loadAssessments(id = offeringId): Promise<boolean> {
    const normalized = id.trim();
    if (!normalized) {
      setMessage("Enter an active course offering identifier first.");
      return false;
    }
    const sequence = ++loadSequence.current;
    setLoading(true);
    setMessage("");
    try {
      const result: unknown = await request<unknown>(
        "/academic/gradebook/offerings/" + encodeURIComponent(normalized) + "/assessments"
      );
      if (sequence !== loadSequence.current) return false;
      if (!isAssessmentList(result, normalized)) throw new Error("INVALID_RESPONSE");
      setItems(result.items);
      const firstOpen = result.items.find(item => item.status === "open");
      const nextScoreAssessment = result.items.some(item => item._id === selectedScoreAssessmentId && item.status === "open")
        ? selectedScoreAssessmentId : firstOpen?._id ?? "";
      if (nextScoreAssessment !== selectedScoreAssessmentId) {
        scoreLoadSequence.current += 1;
        setScoreItems([]); setScoreLoadedOffering(""); setScoreLoadedAssessment(""); setScoreDrafts({}); setScoreSavingEnrollmentId(""); setScoreMessage("");
      }
      setSelectedScoreAssessmentId(nextScoreAssessment);
      setLoadedOffering(normalized);
      setOfferingId(normalized);
      return true;
    } catch (error) {
      if (sequence !== loadSequence.current) return false;
      setItems([]);
      setLoadedOffering("");
      setMessage(error instanceof Error && error.message === "AUTH"
        ? "Your session or Gradebook read permission is missing. Sign in again or contact your institution administrator."
        : error instanceof Error && error.message === "INVALID_RESPONSE"
          ? "The Gradebook returned an invalid or mismatched response. The records were rejected and not displayed."
          : "The active course offering could not be loaded. Confirm the identifier, tenant and API availability.");
      return false;
    } finally {
      if (sequence === loadSequence.current) setLoading(false);
    }
  }

  async function loadRoster() {
    const targetOffering = loadedOffering;
    if (!targetOffering) {
      setRosterMessage("Load the selected active course offering before requesting its roster.");
      return;
    }
    const sequence = ++rosterLoadSequence.current;
    identityLoadSequence.current += 1;
    accountLinkLoadSequence.current += 1;
    setAccountLinkItems([]);
    setAccountLinksLoadedOffering("");
    setAccountLinksMessage("");
    setIdentityLinkAction(null);
    scoreLoadSequence.current += 1;
    setScoreItems([]); setScoreLoadedOffering(""); setScoreLoadedAssessment(""); setScoreDrafts({}); setScoreSavingEnrollmentId(""); setScoreMessage("");
    setIdentityItems([]);
    setIdentityLoadedOffering("");
    setIdentityMessage("");
    setIdentityLoading(false);
    setRosterLoading(true);
    setRosterMessage("");
    try {
      const result: unknown = await request<unknown>(
        "/academic/gradebook/offerings/" + encodeURIComponent(targetOffering) + "/enrollments"
      );
      if (sequence !== rosterLoadSequence.current) return;
      if (!isEnrollmentRoster(result)) throw new Error("INVALID_RESPONSE");
      setRosterItems(result.items);
      setRosterLoadedOffering(targetOffering);
    } catch (error) {
      if (sequence !== rosterLoadSequence.current) return;
      setRosterItems([]);
      setRosterLoadedOffering("");
      setRosterMessage(error instanceof Error && error.message === "AUTH"
        ? "Your session or academic.gradebook.roster.read permission is missing. No enrollment data was displayed."
        : error instanceof Error && error.message === "INVALID_RESPONSE"
          ? "The roster service returned malformed, duplicate or identity-bearing data. The response was rejected."
          : "The active enrollment roster could not be loaded. Confirm the selected offering, tenant and API availability.");
    } finally {
      if (sequence === rosterLoadSequence.current) setRosterLoading(false);
    }
  }

  async function loadEnrollmentIdentities() {
    const targetOffering = loadedOffering;
    if (!targetOffering) {
      setIdentityMessage("Load the selected active course offering before requesting student identities.");
      return;
    }
    const sequence = ++identityLoadSequence.current;
    accountLinkLoadSequence.current += 1;
    setAccountLinkItems([]);
    setAccountLinksLoadedOffering("");
    setAccountLinksMessage("");
    setIdentityLinkAction(null);
    setIdentityItems([]);
    setIdentityLoadedOffering("");
    setIdentityLoading(true);
    setIdentityMessage("");
    try {
      const result: unknown = await request<unknown>(
        "/academic/gradebook/offerings/" + encodeURIComponent(targetOffering) + "/enrollment-identities"
      );
      if (sequence !== identityLoadSequence.current) return;
      if (!isEnrollmentIdentityProjection(result)) throw new Error("INVALID_RESPONSE");
      setIdentityItems(result.items);
      setIdentityLoadedOffering(targetOffering);
    } catch (error) {
      if (sequence !== identityLoadSequence.current) return;
      setIdentityItems([]);
      setIdentityLoadedOffering("");
      setIdentityMessage(error instanceof Error && error.message === "AUTH"
        ? "Your session or academic.gradebook.identity.read permission is missing. Student identity data was not displayed."
        : error instanceof Error && error.message === "INVALID_RESPONSE"
          ? "The identity service returned malformed or over-disclosing data. The response was rejected."
          : "The separately authorized student identity projection could not be loaded. Confirm the selected offering, tenant and API availability.");
    } finally {
      if (sequence === identityLoadSequence.current) setIdentityLoading(false);
    }
  }

  async function loadOfferingStudentAccountLinks(id = loadedOffering): Promise<boolean> {
    const targetOffering = id.trim();
    if (!targetOffering) {
      setAccountLinksMessage("Load an active course offering before managing student account links.");
      return false;
    }
    const sequence = ++accountLinkLoadSequence.current;
    setAccountLinksLoading(true);
    setAccountLinksMessage("");
    try {
      const result: unknown = await request<unknown>(
        "/academic/gradebook/offerings/" + encodeURIComponent(targetOffering) + "/student-account-links"
      );
      if (sequence !== accountLinkLoadSequence.current) return false;
      if (!isOfferingStudentAccountLinkList(result, targetOffering)) throw new Error("INVALID_RESPONSE");
      setAccountLinkItems(result.items);
      setAccountLinksLoadedOffering(targetOffering);
      return true;
    } catch (error) {
      if (sequence !== accountLinkLoadSequence.current) return false;
      setAccountLinkItems([]);
      setAccountLinksLoadedOffering("");
      setAccountLinksMessage(error instanceof Error && error.message === "AUTH"
        ? "Your session or academic.records.student-identity.read permission is missing. Account-link status was not displayed."
        : error instanceof Error && error.message === "INVALID_RESPONSE"
          ? "The account-link service returned malformed, duplicate or over-disclosing data. The response was rejected."
          : "Student account-link status could not be loaded. Confirm the selected offering, tenant and API availability.");
      return false;
    } finally {
      if (sequence === accountLinkLoadSequence.current) setAccountLinksLoading(false);
    }
  }

  function beginStudentIdentityLinkAction(item: OfferingStudentAccountLink, displayName: string) {
    if (accountLinksLoadedOffering !== loadedOffering || !loadedOffering) {
      setAccountLinksMessage("Load and verify account-link status before changing a student identity link.");
      return;
    }
    if (item.status === "UNLINKED" && item.studentResourceId) {
      setIdentityLinkAction({ kind: "link", studentResourceId: item.studentResourceId, displayName, subjectId: "" });
      setIdentityLinkSubjectId("");
      setIdentityLinkReason("");
      setAccountLinksMessage("");
      return;
    }
    if ((item.status === "ACTIVE" || item.status === "INVALID") && item.studentResourceId && item.subjectId) {
      setIdentityLinkAction({ kind: "revoke", studentResourceId: item.studentResourceId, displayName, subjectId: item.subjectId });
      setIdentityLinkSubjectId("");
      setIdentityLinkReason("");
      setAccountLinksMessage("");
    }
  }

  async function submitStudentIdentityLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const action = identityLinkAction;
    const targetOffering = loadedOffering;
    if (!action || !targetOffering || accountLinksLoadedOffering !== targetOffering) return;
    const subjectId = action.kind === "link" ? identityLinkSubjectId.trim() : action.subjectId;
    if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(subjectId)) {
      setAccountLinksMessage("Enter a valid exact identity-provider subject identifier.");
      return;
    }
    if (action.kind === "revoke" && identityLinkReason.trim().length < 5) {
      setAccountLinksMessage("A revocation reason of at least five characters is required.");
      return;
    }
    const sequence = ++accountLinkMutationSequence.current;
    setIdentityLinkSaving(true);
    setAccountLinksMessage("");
    try {
      const path = "/academic/gradebook/students/" + encodeURIComponent(action.studentResourceId) + "/identity-links" +
        (action.kind === "revoke" ? "/revoke" : "");
      const payload = action.kind === "link"
        ? { subjectId }
        : { subjectId, reason: identityLinkReason.trim() };
      const result: unknown = await request<unknown>(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      if (sequence !== accountLinkMutationSequence.current || targetOffering !== loadedOffering) return;
      const expectedStatus = action.kind === "link" ? "ACTIVE" : "REVOKED";
      if (!isStudentIdentityLinkMutation(result, action.studentResourceId, subjectId, expectedStatus)) {
        throw new Error("INVALID_RESPONSE");
      }
      setIdentityLinkAction(null);
      setIdentityLinkSubjectId("");
      setIdentityLinkReason("");
      const refreshed = await loadOfferingStudentAccountLinks(targetOffering);
      if (refreshed) setAccountLinksMessage(action.kind === "link"
        ? "The active student account was linked to the institutional student record."
        : "The student account link was revoked; its audit history remains preserved.");
    } catch (error) {
      if (sequence !== accountLinkMutationSequence.current || targetOffering !== loadedOffering) return;
      setAccountLinksMessage(error instanceof Error && error.message === "AUTH"
        ? "Your session or academic.records.student-identity.link/revoke permission is missing."
        : error instanceof Error && error.message === "INVALID_RESPONSE"
          ? "The identity-link service returned a response that did not match the requested student and account."
          : action.kind === "link"
            ? "The account could not be linked. Verify that the exact account has an active student membership in this tenant and is not already linked."
            : "The account link could not be revoked. Reload its current state and confirm the revocation reason.");
    } finally {
      if (sequence === accountLinkMutationSequence.current) setIdentityLinkSaving(false);
    }
  }

  async function loadScoreRegister() {
    const targetOffering = loadedOffering;
    const targetAssessment = selectedScoreAssessmentId;
    if (!targetOffering || !targetAssessment) {
      setScoreMessage("Load an active course offering and select an open assessment before loading score entry.");
      return;
    }
    const sequence = ++scoreLoadSequence.current;
    setScoreLoading(true);
    setScoreMessage("");
    try {
      const result: unknown = await request<unknown>(
        "/academic/gradebook/offerings/" + encodeURIComponent(targetOffering) +
        "/assessments/" + encodeURIComponent(targetAssessment) + "/entries"
      );
      if (sequence !== scoreLoadSequence.current) return;
      if (!isAssessmentEntryList(result, targetOffering, targetAssessment)) throw new Error("INVALID_RESPONSE");
      setScoreItems(result.items);
      setScoreMaxScore(result.maxScore);
      setScoreLoadedOffering(targetOffering);
      setScoreLoadedAssessment(targetAssessment);
      setScoreDrafts(Object.fromEntries(result.items.map(item => [
        item.enrollmentId, item.score === null ? "" : String(item.score)
      ])));
    } catch (error) {
      if (sequence !== scoreLoadSequence.current) return;
      setScoreItems([]);
      setScoreLoadedOffering("");
      setScoreLoadedAssessment("");
      setScoreDrafts({});
      setScoreMessage(error instanceof Error && error.message === "AUTH"
        ? "Your session or academic.gradebook.score.read permission is missing. No score records were displayed."
        : error instanceof Error && error.message === "INVALID_RESPONSE"
          ? "The score register returned malformed, duplicate or out-of-range data. The response was rejected."
          : "The score register could not be loaded. Confirm the assessment is open and the selected tenant is correct.");
    } finally {
      if (sequence === scoreLoadSequence.current) setScoreLoading(false);
    }
  }

  async function loadScoreHistory(enrollmentId: string) {
    const targetOffering = scoreLoadedOffering;
    const targetAssessment = scoreLoadedAssessment;
    if (!targetOffering || !targetAssessment || targetOffering !== loadedOffering || targetAssessment !== selectedScoreAssessmentId) {
      setScoreHistoryMessage("Refresh the score register before reading score history.");
      return;
    }
    if (scoreHistoryExpandedId === enrollmentId) { setScoreHistoryExpandedId(""); return; }
    setScoreHistoryExpandedId(enrollmentId);
    if (scoreHistory[enrollmentId]) return;
    const sequence = ++scoreHistoryLoadSequence.current;
    setScoreHistoryLoadingId(enrollmentId);
    setScoreHistoryMessage("");
    try {
      const result: unknown = await request<unknown>(
        "/academic/gradebook/offerings/" + encodeURIComponent(targetOffering) +
        "/assessments/" + encodeURIComponent(targetAssessment) +
        "/entries/" + encodeURIComponent(enrollmentId) + "/history"
      );
      if (sequence !== scoreHistoryLoadSequence.current) return;
      if (!isGradebookScoreHistoryList(result, targetOffering, targetAssessment, enrollmentId)) throw new Error("INVALID_RESPONSE");
      setScoreHistory(current => ({ ...current, [enrollmentId]: result.items }));
    } catch (error) {
      if (sequence !== scoreHistoryLoadSequence.current) return;
      setScoreHistoryMessage(error instanceof Error && error.message === "AUTH"
        ? "Your session or score-history read permission is missing. No history was displayed."
        : "Score history could not be loaded or did not match the selected tenant records.");
      setScoreHistoryExpandedId("");
    } finally {
      if (sequence === scoreHistoryLoadSequence.current) setScoreHistoryLoadingId("");
    }
  }

  async function loadScoreHistory(entry: GradebookScoreEntry) {
    const targetOffering = scoreLoadedOffering;
    const targetAssessment = scoreLoadedAssessment;
    if (!targetOffering || !targetAssessment || targetOffering !== loadedOffering) return;
    const sequence = ++scoreHistoryLoadSequence.current;
    setScoreHistoryLoadingEnrollmentId(entry.enrollmentId);
    setScoreHistoryMessage("");
    try {
      const result: unknown = await request<unknown>(
        "/academic/gradebook/offerings/" + encodeURIComponent(targetOffering) +
          "/assessments/" + encodeURIComponent(targetAssessment) +
          "/entries/" + encodeURIComponent(entry.enrollmentId) + "/history"
      );
      if (sequence !== scoreHistoryLoadSequence.current || targetOffering !== loadedOffering) return;
      if (!isScoreHistoryList(result, targetOffering, targetAssessment, entry.enrollmentId)) throw new Error("INVALID_RESPONSE");
      setScoreHistory(current => ({ ...current, [entry.enrollmentId]: result.items }));
      setScoreHistoryExpandedEnrollmentId(entry.enrollmentId);
    } catch (error) {
      if (sequence !== scoreHistoryLoadSequence.current || targetOffering !== loadedOffering) return;
      setScoreHistoryMessage(error instanceof Error && error.message === "AUTH"
        ? "Your academic.gradebook.score.history.read permission is required to view score history."
        : "Score history could not be loaded or the response did not match the selected enrollment.");
    } finally {
      if (sequence === scoreHistoryLoadSequence.current && targetOffering === loadedOffering) setScoreHistoryLoadingEnrollmentId("");
    }
  }

  async function saveDraftScore(entry: GradebookScoreEntry) {
    const targetOffering = scoreLoadedOffering;
    const targetAssessment = scoreLoadedAssessment;
    if (!targetOffering || !targetAssessment || targetOffering !== loadedOffering || targetAssessment !== selectedScoreAssessmentId) {
      setScoreMessage("Refresh the score register before saving.");
      return;
    }
    const raw = scoreDrafts[entry.enrollmentId] ?? "";
    let payload: ReturnType<typeof buildGradebookScorePayload>;
    try {
      payload = buildGradebookScorePayload(raw, scoreMaxScore, entry.enrollmentId, entry.revision);
    } catch {
      setScoreMessage("Enter a valid numeric score from 0 to " + scoreMaxScore + " and refresh the enrollment revision before saving.");
      return;
    }
    const sequence = scoreLoadSequence.current;
    setScoreSavingEnrollmentId(entry.enrollmentId);
    setScoreMessage("");
    try {
      const result: unknown = await request<unknown>(
        "/academic/gradebook/offerings/" + encodeURIComponent(targetOffering) +
        "/assessments/" + encodeURIComponent(targetAssessment) +
        "/entries/" + encodeURIComponent(entry.enrollmentId),
        { method: "PUT", body: JSON.stringify(payload) }
      );
      if (sequence !== scoreLoadSequence.current) return;
      if (!isSavedScoreEntry(result, targetOffering, targetAssessment, entry.enrollmentId, scoreMaxScore)) {
        throw new Error("INVALID_RESPONSE");
      }
      setScoreItems(current => current.map(item => item.enrollmentId === entry.enrollmentId
        ? { ...item, score: result.score, revision: result.revision, status: "draft", updatedAt: result.updatedAt }
        : item));
      setScoreDrafts(current => ({ ...current, [entry.enrollmentId]: String(result.score) }));
      setScoreHistory(current => { const next = { ...current }; delete next[entry.enrollmentId]; return next; });
      if (scoreHistoryExpandedId === entry.enrollmentId) setScoreHistoryExpandedId("");
      setScoreMessage("Draft score saved for " + entry.enrollmentId + ". Revision " + result.revision + ".");
    } catch (error) {
      if (sequence !== scoreLoadSequence.current) return;
      setScoreMessage(error instanceof Error && error.message === "AUTH"
        ? "Your session or academic.gradebook.score.write permission is missing. The score was not saved."
        : error instanceof Error && error.message === "INVALID_RESPONSE"
          ? "The score service returned an invalid response. Refresh before continuing."
          : "The score was not saved. The assessment may have closed or another staff member may have changed this entry; refresh the register and retry.");
    } finally {
      if (sequence === scoreLoadSequence.current) setScoreSavingEnrollmentId("");
    }
  }

  async function createAssessment(event: FormEvent) {
    event.preventDefault();
    if (!loadedOffering) {
      setMessage("Load an active course offering before creating an assessment.");
      return;
    }
    let payload: ReturnType<typeof buildGradeAssessmentPayload>;
    try {
      payload = buildGradeAssessmentPayload({ name, description, maxScore, weight, dueAt }, remainingWeight);
    } catch (error) {
      const code = error instanceof Error ? error.message : "";
      setMessage(code === "ASSESSMENT_NAME_INVALID" ? "Enter an assessment name up to 160 characters."
        : code === "ASSESSMENT_DESCRIPTION_INVALID" ? "Assessment description must be no more than 2,000 characters."
        : code === "ASSESSMENT_MAX_SCORE_INVALID" ? "Maximum score must be a finite number greater than zero."
        : code === "ASSESSMENT_WEIGHT_INVALID" ? "Weight must be a valid percentage within the remaining course weight budget."
        : "Enter a valid assessment due date.");
      return;
    }
    setSaving(true);
    setMessage("");
    try {
      const created: unknown = await request<unknown>(
        "/academic/gradebook/offerings/" + encodeURIComponent(loadedOffering) + "/assessments",
        {
          method: "POST",
          body: JSON.stringify(payload)
        }
      );
      if (!isAssessmentMutationResult(created, loadedOffering, payload)) {
        throw new Error("INVALID_RESPONSE");
      }
      setName("");
      setDescription("");
      setWeight("");
      setDueAt("");
      const refreshed = await loadAssessments(loadedOffering);
      setMessage(refreshed ? "Draft assessment created." : "Draft assessment was created, but the register could not be refreshed. Use Refresh before continuing.");
    } catch (error) {
      const validationMessages: Record<string, string> = {
        ASSESSMENT_NAME_INVALID: "Enter an assessment name of 1–160 characters.",
        ASSESSMENT_DESCRIPTION_INVALID: "The assessment description must be no more than 2,000 characters.",
        ASSESSMENT_MAX_SCORE_INVALID: "Enter a finite maximum score greater than zero.",
        ASSESSMENT_WEIGHT_INVALID: "Enter a positive weight within the remaining course weight budget.",
        ASSESSMENT_DUE_DATE_INVALID: "Enter a valid assessment due date and time."
      };
      setMessage(error instanceof Error && error.message === "AUTH"
        ? "You do not have permission to create assessments for this course offering."
        : error instanceof Error && error.message === "API"
          ? "Assessment was rejected. Check the course weight budget, values and offering status."
          : error instanceof Error && validationMessages[error.message]
            ? validationMessages[error.message]
            : "Assessment creation failed. Check the values and retry.");
    } finally {
      setSaving(false);
    }
  }

  async function openAssessment(assessment: Assessment) {
    if (!loadedOffering || assessment.status !== "draft") return;
    if (!window.confirm("Open " + assessment.name + "? The course offering's assessment weights must total exactly 100%.")) return;
    const targetOffering = loadedOffering;
    const mutation = ++assessmentActionSequence.current;
    setSaving(true);
    setMessage("");
    try {
      const opened: unknown = await request<unknown>(
        "/academic/gradebook/offerings/" + encodeURIComponent(targetOffering) +
          "/assessments/" + encodeURIComponent(assessment._id) + "/open",
        { method: "POST" }
      );
      if (mutation !== assessmentActionSequence.current || targetOffering !== loadedOffering) return;
      if (!isAssessmentOpenResult(opened, assessment._id)) throw new Error("INVALID_RESPONSE");
      const refreshed = await loadAssessments(targetOffering);
      if (mutation !== assessmentActionSequence.current || targetOffering !== loadedOffering) return;
      setMessage(refreshed ? "Assessment opened." : "Assessment was opened, but the register could not be refreshed. Use Refresh before continuing.");
    } catch (error) {
      if (mutation !== assessmentActionSequence.current || targetOffering !== loadedOffering) return;
      setMessage(error instanceof Error && error.message === "AUTH"
        ? "You do not have permission to open this assessment."
        : "Assessment could not be opened. Confirm the total assessment weight is exactly 100% and refresh the course offering.");
    } finally {
      if (mutation === assessmentActionSequence.current && targetOffering === loadedOffering) setSaving(false);
    }
  }

  async function submitAssessment(assessment: Assessment) {
    if (!loadedOffering || assessment.status !== "open") return;
    if (!window.confirm("Submit " + assessment.name + " for independent moderation? The saved scores will be locked.")) return;
    const mutation = ++assessmentSubmissionSequence.current;
    const targetOffering = loadedOffering;
    setSaving(true);
    setMessage("");
    try {
      const result: unknown = await request<unknown>(
        "/academic/gradebook/offerings/" + encodeURIComponent(targetOffering) +
          "/assessments/" + encodeURIComponent(assessment._id) + "/submit",
        { method: "POST" }
      );
      if (mutation !== assessmentSubmissionSequence.current) return;
      if (!result || typeof result !== "object" ||
          (result as { assessmentId?: unknown }).assessmentId !== assessment._id ||
          (result as { status?: unknown }).status !== "submitted" ||
          !Number.isSafeInteger((result as { submittedCount?: unknown }).submittedCount) ||
          typeof (result as { submittedAt?: unknown }).submittedAt !== "string") {
        throw new Error("INVALID_RESPONSE");
      }
      const refreshed = await loadAssessments(targetOffering);
      if (mutation !== assessmentSubmissionSequence.current) return;
      setMessage(refreshed
        ? "Assessment submitted for independent moderation. Saved scores are now locked."
        : "Assessment was submitted, but the register could not be refreshed. Use Refresh before continuing.");
    } catch (error) {
      if (mutation !== assessmentSubmissionSequence.current) return;
      setMessage(error instanceof Error && error.message === "AUTH"
        ? "You do not have permission to submit this assessment for moderation."
        : error instanceof Error && error.message === "INVALID_RESPONSE"
          ? "The submission service returned an invalid response. Refresh the assessment register."
          : "Assessment submission was rejected. Confirm every active enrollment has a saved score, then refresh and retry.");
    } finally {
      if (mutation === assessmentSubmissionSequence.current) setSaving(false);
    }
  }

  async function reopenReturnedAssessment(assessment: Assessment) {
    if (!loadedOffering || assessment.status !== "rejected") return;
    const reason = (moderationNotes[assessment._id] ?? "").trim();
    if (reason.length < 10 || reason.length > 2000) {
      setModerationMessage("A reopening reason between 10 and 2000 characters is required.");
      return;
    }
    if (!window.confirm("Reopen " + assessment.name + " for correction? The original submission and moderation decision will remain in immutable history.")) return;
    const targetOffering = loadedOffering;
    const mutation = ++assessmentActionSequence.current;
    setModerationSavingId(assessment._id);
    setModerationMessage("");
    try {
      const result: unknown = await request<unknown>(
        "/academic/gradebook/offerings/" + encodeURIComponent(targetOffering) +
          "/assessments/" + encodeURIComponent(assessment._id) + "/reopen",
        {
          method: "POST",
          body: JSON.stringify({ reason, expectedUpdatedAt: assessment.updatedAt })
        }
      );
      if (mutation !== assessmentActionSequence.current || targetOffering !== loadedOffering) return;
      if (!result || typeof result !== "object" ||
          (result as { assessmentId?: unknown }).assessmentId !== assessment._id ||
          (result as { status?: unknown }).status !== "open" ||
          typeof (result as { reopenedAt?: unknown }).reopenedAt !== "string" ||
          !Number.isFinite(Date.parse((result as { reopenedAt: string }).reopenedAt))) {
        throw new Error("INVALID_RESPONSE");
      }
      const refreshed = await loadAssessments(loadedOffering);
      setModerationNotes(current => ({ ...current, [assessment._id]: "" }));
      setModerationMessage(refreshed
        ? "Returned assessment reopened. The original submitter can now correct draft scores."
        : "Assessment was reopened, but the register could not be refreshed. Use Refresh before continuing.");
    } catch (error) {
      if (mutation !== assessmentActionSequence.current || targetOffering !== loadedOffering) return;
      setModerationMessage(error instanceof Error && error.message === "AUTH"
        ? "Only an account with the original-submitter reopening permission can reopen this assessment."
        : error instanceof Error && error.message === "INVALID_RESPONSE"
          ? "The reopening service returned an invalid response. Refresh before continuing."
          : "The assessment could not be reopened. Confirm you are its original submitter and refresh the current version.");
    } finally {
      if (mutation === assessmentActionSequence.current && targetOffering === loadedOffering) setModerationSavingId("");
    }
  }

  async function loadModerationHistory(assessment: Assessment) {
    if (!loadedOffering) return;
    const targetOffering = loadedOffering;
    const sequence = ++moderationHistoryLoadSequence.current;
    setModerationHistoryLoadingId(assessment._id);
    setModerationMessage("");
    try {
      const result: unknown = await request<unknown>(
        "/academic/gradebook/offerings/" + encodeURIComponent(targetOffering) +
          "/assessments/" + encodeURIComponent(assessment._id) + "/moderation-history"
      );
      if (sequence !== moderationHistoryLoadSequence.current || targetOffering !== loadedOffering) return;
      if (!isModerationHistoryList(result, targetOffering, assessment._id)) throw new Error("INVALID_RESPONSE");
      setModerationHistory(current => ({ ...current, [assessment._id]: result.items }));
      setModerationHistoryExpandedId(assessment._id);
    } catch (error) {
      if (sequence !== moderationHistoryLoadSequence.current || targetOffering !== loadedOffering) return;
      setModerationMessage(error instanceof Error && error.message === "AUTH"
        ? "You do not have permission to view independent moderation history."
        : "Moderation history could not be loaded. Refresh and retry.");
    } finally {
      if (sequence === moderationHistoryLoadSequence.current && targetOffering === loadedOffering) setModerationHistoryLoadingId("");
    }
  }


  async function publishApprovedAssessment(assessment: Assessment) {
    if (!loadedOffering || assessment.status !== "approved") return;
    if (!window.confirm("Publish " + assessment.name + "? Only independently approved assessment scores will contribute to weighted course results.")) return;
    const targetOffering = loadedOffering;
    const mutation = ++assessmentActionSequence.current;
    setModerationSavingId(assessment._id);
    setModerationMessage("");
    try {
      const result: unknown = await request<unknown>(
        "/academic/gradebook/offerings/" + encodeURIComponent(targetOffering) +
          "/assessments/" + encodeURIComponent(assessment._id) + "/publish",
        { method: "POST" }
      );
      if (mutation !== assessmentActionSequence.current || targetOffering !== loadedOffering) return;
      if (!result || typeof result !== "object" ||
          (result as { assessmentId?: unknown }).assessmentId !== assessment._id ||
          (result as { status?: unknown }).status !== "published" ||
          typeof (result as { publishedAt?: unknown }).publishedAt !== "string" ||
          !Number.isFinite(Date.parse((result as { publishedAt: string }).publishedAt))) {
        throw new Error("INVALID_RESPONSE");
      }
      const refreshed = await loadAssessments(loadedOffering);
      setModerationMessage(refreshed
        ? "Assessment published. It is now eligible for weighted course-result calculation."
        : "Assessment was published, but the register could not be refreshed. Refresh before continuing.");
    } catch (error) {
      if (mutation !== assessmentActionSequence.current || targetOffering !== loadedOffering) return;
      setModerationMessage(error instanceof Error && error.message === "AUTH"
        ? "You do not have permission to publish independently approved assessment scores."
        : "Assessment publication failed. Confirm the assessment is approved with distinct submitter and moderator attribution, then refresh.");
    } finally {
      if (mutation === assessmentActionSequence.current && targetOffering === loadedOffering) setModerationSavingId("");
    }
  }

  async function decideModeration(assessment: Assessment, decision: "approve" | "return") {
    if (!loadedOffering || assessment.status !== "submitted") return;
    const note = (moderationNotes[assessment._id] ?? "").trim();
    if (decision === "return" && (note.length < 10 || note.length > 2000)) {
      setModerationMessage("A return reason between 10 and 2000 characters is required.");
      return;
    }
    if (note.length > 2000) {
      setModerationMessage("The moderation note must not exceed 2000 characters.");
      return;
    }
    const label = decision === "approve" ? "approve" : "return";
    if (!window.confirm("Are you sure you want to " + label + " " + assessment.name + "? This decision is recorded in immutable moderation history.")) return;
    const targetOffering = loadedOffering;
    const mutation = ++assessmentActionSequence.current;
    setModerationSavingId(assessment._id);
    setModerationMessage("");
    try {
      const result: unknown = await request<unknown>(
        "/academic/gradebook/offerings/" + encodeURIComponent(targetOffering) +
          "/assessments/" + encodeURIComponent(assessment._id) + "/moderate",
        {
          method: "POST",
          body: JSON.stringify({
            decision,
            ...(note ? { note } : {}),
            expectedUpdatedAt: assessment.updatedAt
          })
        }
      );
      if (mutation !== assessmentActionSequence.current || targetOffering !== loadedOffering) return;
      const expectedStatus = decision === "approve" ? "approved" : "rejected";
      if (!result || typeof result !== "object" ||
          (result as { assessmentId?: unknown }).assessmentId !== assessment._id ||
          (result as { status?: unknown }).status !== expectedStatus ||
          typeof (result as { moderatedAt?: unknown }).moderatedAt !== "string" ||
          !Number.isFinite(Date.parse((result as { moderatedAt: string }).moderatedAt))) {
        throw new Error("INVALID_RESPONSE");
      }
      const refreshed = await loadAssessments(targetOffering);
      if (mutation !== assessmentActionSequence.current || targetOffering !== loadedOffering) return;
      const historyResult: unknown = await request<unknown>(
        "/academic/gradebook/offerings/" + encodeURIComponent(targetOffering) +
          "/assessments/" + encodeURIComponent(assessment._id) + "/moderation-history"
      );
      if (mutation !== assessmentActionSequence.current || targetOffering !== loadedOffering) return;
      if (isModerationHistoryList(historyResult, targetOffering, assessment._id)) {
        setModerationHistory(current => ({ ...current, [assessment._id]: historyResult.items }));
        setModerationHistoryExpandedId(assessment._id);
      }
      setModerationNotes(current => ({ ...current, [assessment._id]: "" }));
      setModerationMessage(refreshed
        ? "Independent moderation decision recorded. Assessment status: " + expectedStatus + "."
        : "Moderation decision was recorded, but the assessment register could not be refreshed.");
    } catch (error) {
      if (mutation !== assessmentActionSequence.current || targetOffering !== loadedOffering) return;
      setModerationMessage(error instanceof Error && error.message === "AUTH"
        ? "Your account lacks the independent assessment moderation permission."
        : error instanceof Error && error.message === "INVALID_RESPONSE"
          ? "The moderation service returned an invalid response. Refresh before continuing."
          : "The moderation decision was rejected. The assessment may have changed or you may be its submitter; refresh and retry.");
    } finally {
      if (mutation === assessmentActionSequence.current && targetOffering === loadedOffering) setModerationSavingId("");
    }
  }

  return (
    <div className="workspace-stack">
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Course offering</h2>
            <p>Gradebook records are loaded only for an active offering in your selected tenant.</p>
          </div>
          {loadedOffering && <span className="pill green"><i />Offering loaded</span>}
        </div>
        <div className="offering-lookup">
          <label htmlFor="gradebook-offering">Active course offering</label>
          <div className="offering-lookup-row">
            <select id="gradebook-offering" value={offeringId} onChange={event => selectOffering(event.target.value)} disabled={saving || offeringsLoading}>
              <option value="">{offeringsLoading ? "Loading active offerings…" : "Select an active course offering"}</option>
              {offerings.map(item => {
                const label = [item.code, item.title].filter(Boolean).join(" · ");
                return <option key={item.courseOfferingId} value={item.courseOfferingId}>
                  {label ? label + " — " : ""}{item.courseOfferingId}
                </option>;
              })}
            </select>
            <button type="button" className="btn primary" disabled={loading || !offeringId.trim()} onClick={() => void loadAssessments()}>
              {loading ? "Loading…" : "Load offering"}
            </button>
            <button type="button" className="btn secondary" disabled={offeringsLoading || saving} onClick={() => void loadOfferings()}>
              {offeringsLoading ? "Refreshing…" : "Refresh offerings"}
            </button>
          </div>
          {offeringsMessage && <p className="form-hint" role="status">{offeringsMessage}</p>}
          {!offeringsLoading && !offeringsMessage && offerings.length === 0 && <p className="form-hint">No active course offerings are available in the selected tenant.</p>}
          <p className="form-hint">Only active offerings visible to your authenticated tenant and Gradebook read permission are listed. The API rechecks tenant ownership and offering status for every operation.</p>
        </div>
      </section>

      {message && <div className="alert" role="status">{message}</div>}

      {loadedOffering && <>
        <div className="panel">
          <div className="panel-head">
            <div><h2>Gradebook workflows</h2><p>Choose an academic workflow. Only connected and permission-checked operations are enabled.</p></div>
            <span className="pill green"><i/>Assessment setup available</span>
          </div>
          <div className="domain-workspace-tabs" role="tablist" aria-label="Gradebook workflows">
            {GRADEBOOK_TABS.map((tab, index) => <button
              key={tab.id}
              ref={element => { tabRefs.current[index] = element; }}
              id={"gradebook-tab-" + tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              aria-controls={"gradebook-panel-" + tab.id}
              tabIndex={activeTab === tab.id ? 0 : -1}
              className={activeTab === tab.id ? "active" : ""}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={event => handleTabKeyDown(event, index)}
            >
              {tab.label} {!tab.available && <span className="pill amber">API pending</span>}
            </button>)}
          </div>
        </div>
        <div id="gradebook-panel-assessments" role="tabpanel" aria-labelledby="gradebook-tab-assessments" tabIndex={0} hidden={activeTab !== "assessments"}>
        <section className="gradebook-metrics">
          <article className="panel metric-card"><span>ASSESSMENTS</span><strong>{items.length}</strong><small>Maximum 100 per offering</small></article>
          <article className="panel metric-card"><span>WEIGHT ALLOCATED</span><strong>{totalWeight.toFixed(2)}%</strong><small>{remainingWeight.toFixed(2)}% remaining</small></article>
          <article className="panel metric-card"><span>WEIGHT CHECK</span><strong>{Math.abs(totalWeight - 100) <= 0.000001 ? "Complete" : "Incomplete"}</strong><small>Opening requires exactly 100%</small></article>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Create assessment</h2>
              <p>{definitionsLocked ? "Assessment definitions are locked because an assessment has been opened." : "New assessments begin in draft status. The combined weight cannot exceed 100%."}</p>
            </div>
          </div>
          <form onSubmit={createAssessment}>
            <div className="form-grid">
              <label>Assessment name<input required minLength={1} maxLength={160} value={name} onChange={event => setName(event.target.value)} placeholder="Final examination"/></label>
              <label>Maximum score<input required type="number" min="0.000001" step="any" value={maxScore} onChange={event => setMaxScore(event.target.value)}/></label>
              <label>Weight percentage<input required type="number" min="0.000001" max={remainingWeight} step="any" value={weight} onChange={event => setWeight(event.target.value)} placeholder={remainingWeight.toFixed(2)}/></label>
              <label>Due date and time (optional)<input type="datetime-local" value={dueAt} onChange={event => setDueAt(event.target.value)}/></label>
              <label className="wide-field">Description (optional)<input maxLength={2000} value={description} onChange={event => setDescription(event.target.value)} placeholder="Assessment scope and instructions"/></label>
            </div>
            <div className="form-actions"><button className="btn primary" disabled={saving || definitionsLocked || !name.trim() || !weight || Number(weight) > remainingWeight}>{saving ? "Saving…" : "Create draft assessment"}</button></div>
          </form>
        </section>

        <section className="panel table-panel">
          <div className="panel-head">
            <div><h2>Assessment register</h2><p>{visibleAssessments.length} of {items.length} assessment{items.length === 1 ? "" : "s"} · course offering {loadedOffering}</p></div>
            <button type="button" className="btn secondary" onClick={() => void loadAssessments(loadedOffering)} disabled={loading || saving}>Refresh</button>
          </div>
          <div className="gradebook-register-filters">
            <label>Search assessments<input type="search" value={assessmentQuery} onChange={event => setAssessmentQuery(event.target.value)} placeholder="Search name, description or ID…" aria-controls="gradebook-assessment-results" /></label>
            <label>Assessment status<select value={assessmentStatus} onChange={event => setAssessmentStatus(event.target.value as AssessmentStatusFilter)}><option value="all">All statuses</option><option value="draft">Draft</option><option value="open">Open</option><option value="submitted">Submitted</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="published">Published</option></select></label>
            {(assessmentQuery || assessmentStatus !== "all") && <button type="button" className="btn secondary" onClick={() => { setAssessmentQuery(""); setAssessmentStatus("all"); }}>Clear filters</button>}
          </div>
          <div id="gradebook-assessment-results" aria-live="polite">
          {loading ? <div className="loading">Loading assessments…</div> : items.length === 0 ? (
            <div className="empty"><span>✓</span><h3>No assessments yet</h3><p>Create the first assessment for this active course offering.</p></div>
          ) : visibleAssessments.length === 0 ? (
            <div className="empty"><h3>No matching assessments</h3><p>Change the search term or status filter.</p><button type="button" className="btn secondary" onClick={() => { setAssessmentQuery(""); setAssessmentStatus("all"); }}>Clear filters</button></div>
          ) : (
            <div className="table-scroll">
              <table>
                <caption className="sr-only">Assessment register for the selected course offering, including score limits, weighting, due dates, lifecycle status and available actions</caption>
                <thead><tr><th scope="col">Assessment</th><th scope="col">Maximum score</th><th scope="col">Weight</th><th scope="col">Due</th><th scope="col">Status</th><th scope="col">Action</th></tr></thead>
                <tbody>{visibleAssessments.map(item => <tr key={item._id}>
                  <td><b>{item.name}</b><small>{item.description || item._id}</small></td>
                  <td>{item.maxScore}</td>
                  <td>{item.weightPercentage.toFixed(2)}%</td>
                  <td>{item.dueAt ? new Date(item.dueAt).toLocaleString() : "—"}</td>
                  <td><span className={"pill " + (item.status === "open" ? "green" : item.status === "rejected" ? "red" : "neutral")}><i/>{item.status}</span></td>
                  <td>{item.status === "draft" ? <button type="button" className="text-button" disabled={saving || !canOpen} aria-label={"Open assessment " + item.name + " (" + item._id + ")"} onClick={() => void openAssessment(item)}>Open</button> : item.status === "open" ? <button type="button" className="text-button" disabled={saving} aria-label={"Submit assessment " + item.name + " (" + item._id + ") for moderation"} onClick={() => void submitAssessment(item)}>Submit for moderation</button> : item.status === "submitted" ? <span className="muted">Awaiting independent moderation</span> : "—"}</td>
                </tr>)}</tbody>
              </table>
            </div>
          )}
          </div>
        </section>
        <div className="inline-note"><b>Connected API boundary:</b> assessment listing, draft creation and opening are available. Other Gradebook workflows are explicitly marked as pending until their tenant-scoped API contracts and authorization rules are implemented.</div>
        </div>
        <section id="gradebook-panel-roster" role="tabpanel" aria-labelledby="gradebook-tab-roster" tabIndex={0} className="panel" hidden={activeTab !== "roster"}>
          <div className="panel-head">
            <div><h2>Active course roster & score entry</h2><p>Verified active enrollment references for {loadedOffering || "the selected course offering"}. Membership, identity disclosure and draft score writes each use separate permissioned API operations.</p></div>
            <span className="pill green"><i/>Roster read available</span>
          </div>
          <div className="row-actions">
            <button type="button" className="btn primary" onClick={() => void loadRoster()} disabled={!loadedOffering || rosterLoading || saving}>
              {rosterLoading ? "Loading roster…" : rosterLoadedOffering === loadedOffering ? "Refresh roster" : "Load active roster"}
            </button>
            <button type="button" className="btn secondary" onClick={() => void loadEnrollmentIdentities()} disabled={!loadedOffering || identityLoading || saving}>
              {identityLoading ? "Loading identities…" : identityLoadedOffering === loadedOffering ? "Refresh student identities" : "Load student identities"}
            </button>
            <button type="button" className="btn secondary" onClick={() => void loadOfferingStudentAccountLinks()} disabled={!loadedOffering || accountLinksLoading || identityLinkSaving}>
              {accountLinksLoading ? "Loading account links…" : accountLinksLoadedOffering === loadedOffering ? "Refresh student account links" : "Manage student account links"}
            </button>
            {rosterLoadedOffering === loadedOffering && <span className="form-hint">{rosterItems.length} active enrollment reference(s) · maximum 200</span>}
          </div>
          {!loadedOffering ? <div className="empty"><h3>Load a course offering first</h3><p>Select an active offering and load its assessment register before requesting the roster.</p></div>
            : rosterLoading || identityLoading || accountLinksLoading ? <div className="loading" role="status">Loading authorized roster and identity information…</div>
            : rosterMessage ? <div className="alert" role="alert">{rosterMessage}</div>
            : rosterLoadedOffering !== loadedOffering && identityLoadedOffering !== loadedOffering && accountLinksLoadedOffering !== loadedOffering ? <div className="empty"><h3>Roster not loaded</h3><p>Roster access is separately permission-checked. Load the active roster to retrieve verified enrollment references.</p></div>
            : rosterDisplayItems.length === 0 && (identityLoadedOffering === loadedOffering || rosterLoadedOffering === loadedOffering || accountLinksLoadedOffering === loadedOffering) ? <div className="empty"><h3>No active enrollments found</h3><p>No active enrollment references are registered for this course offering in the current tenant.</p></div>
            : <div className="table-scroll"><table><caption className="sr-only">Course offering enrolment roster with linked student identity, student account and score-entry availability</caption><thead><tr><th scope="col">Enrollment identifier</th><th scope="col">Student identity</th><th scope="col">Student account</th><th scope="col">Score entry</th></tr></thead><tbody>
              {rosterDisplayItems.map(item => {
                const accountLink = accountLinksLoadedOffering === loadedOffering
                  ? accountLinkItems.find(link => link.enrollmentId === item.enrollmentId)
                  : undefined;
                const studentResourceId = accountLink?.studentResourceId || item.student?.studentResourceId || "";
                const displayName = item.student?.displayName || studentResourceId || "Student record";
                return <tr key={item.enrollmentId}>
                  <td><code>{item.enrollmentId}</code></td>
                  <td>{identityLoadedOffering === loadedOffering
                    ? item.student ? <span>{item.student.displayName} <small>({item.student.studentResourceId})</small></span> : <span className="pill amber">Student record not linked</span>
                    : <span className="pill amber">Separate identity permission required</span>}</td>
                  <td>{accountLinksLoadedOffering !== loadedOffering
                    ? <span className="pill neutral">Load account-link status</span>
                    : !accountLink ? <span className="pill amber">No account-link record</span>
                    : accountLink.status === "STUDENT_RECORD_MISSING" ? <span className="pill amber">Student record link required first</span>
                    : accountLink.status === "UNLINKED" ? <button type="button" className="text-button" disabled={!studentResourceId || identityLinkSaving} aria-label={"Link student account for " + displayName + " (" + (studentResourceId ?? "missing student record") + ")"} onClick={() => beginStudentIdentityLinkAction(accountLink, displayName)}>Link student account</button>
                    : <><span className={"pill " + (accountLink.status === "ACTIVE" ? "green" : "amber")}>{accountLink.status === "ACTIVE" ? "Account linked" : "Membership inactive"}</span><small>{accountLink.subjectId}</small><button type="button" className="text-button" disabled={identityLinkSaving} aria-label={"Revoke student account link for " + displayName + " (" + accountLink.subjectId + ")"} onClick={() => beginStudentIdentityLinkAction(accountLink, displayName)}>Revoke link</button></>}</td>
                  <td><span className="pill neutral">Use draft score register below</span></td>
                </tr>;
              })}
            </tbody></table></div>}
          {identityMessage && <div className="alert" role="alert">{identityMessage}</div>}
          {accountLinksMessage && <div className="alert" role="alert">{accountLinksMessage}</div>}
          {identityLinkAction && <form className="form-panel" onSubmit={submitStudentIdentityLink}>
            <div className="panel-head"><div><h3>{identityLinkAction.kind === "link" ? "Link a student account" : "Revoke a student account link"}</h3><p>{identityLinkAction.displayName} · student record <code>{identityLinkAction.studentResourceId}</code></p></div><button type="button" className="close" disabled={identityLinkSaving} onClick={() => setIdentityLinkAction(null)}>×</button></div>
            {identityLinkAction.kind === "link"
              ? <label>Exact identity-provider subject ID<input required maxLength={128} pattern="[A-Za-z0-9][A-Za-z0-9._:-]{0,127}" value={identityLinkSubjectId} onChange={event => setIdentityLinkSubjectId(event.target.value)} placeholder="Enter the verified student account subject ID"/><small>The server verifies that this exact account has an active student membership in this tenant and is not already linked to another student record.</small></label>
              : <><label>Linked account subject ID<input readOnly value={identityLinkAction.subjectId}/></label><label>Revocation reason (5–500 characters)<textarea required minLength={5} maxLength={500} rows={3} value={identityLinkReason} onChange={event => setIdentityLinkReason(event.target.value)} placeholder="Record the reason for revoking this account-to-student link."/></label></>}
            <div className="form-actions"><button type="button" className="btn secondary" disabled={identityLinkSaving} onClick={() => setIdentityLinkAction(null)}>Cancel</button><button type="submit" className="btn primary" disabled={identityLinkSaving || (identityLinkAction.kind === "link" ? !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(identityLinkSubjectId.trim()) : identityLinkReason.trim().length < 5)}>{identityLinkSaving ? "Saving…" : identityLinkAction.kind === "link" ? "Link account" : "Confirm revocation"}</button></div>
          </form>}
          <div className="form-panel">
            <div className="panel-head"><div><h3>Draft score entry</h3><p>Scores can be saved only against an open assessment and an active enrollment in this course offering.</p></div><span className="pill green"><i/>Draft save available</span></div>
            <div className="row-actions">
              <label>Open assessment<select value={selectedScoreAssessmentId} onChange={event => {
                setSelectedScoreAssessmentId(event.target.value);
                scoreLoadSequence.current += 1;
                setScoreItems([]);
                setScoreLoadedOffering("");
                setScoreLoadedAssessment("");
                setScoreDrafts({});
                setScoreSavingEnrollmentId("");
                setScoreMessage("");
              }}>
                <option value="">Select an open assessment</option>
                {items.filter(item => item.status === "open").map(item => <option key={item._id} value={item._id}>{item.name} · max {item.maxScore}</option>)}
              </select></label>
              <button type="button" className="btn primary" onClick={() => void loadScoreRegister()} disabled={!loadedOffering || !selectedScoreAssessmentId || scoreLoading || Boolean(scoreSavingEnrollmentId)}>
                {scoreLoading ? "Loading scores…" : scoreLoadedAssessment === selectedScoreAssessmentId && scoreLoadedOffering === loadedOffering ? "Refresh score register" : "Load score register"}
              </button>
              {scoreLoadedAssessment === selectedScoreAssessmentId && scoreLoadedOffering === loadedOffering && <span className="form-hint">Maximum score: {scoreMaxScore} · {scoreItems.length} active enrollment(s)</span>}
            </div>
            {!items.some(item => item.status === "open") ? <div className="empty"><h4>No open assessment</h4><p>Open a configured assessment after its course weight budget is complete.</p></div>
              : scoreLoading ? <div className="loading" role="status">Loading the bounded score register…</div>
              : scoreLoadedOffering !== loadedOffering || scoreLoadedAssessment !== selectedScoreAssessmentId ? <div className="empty"><h4>Score register not loaded</h4><p>Select an open assessment and load its active enrollment score register.</p></div>
              : scoreItems.length === 0 ? <div className="empty"><h4>No active enrollments</h4><p>There are no active enrollment references to score for this offering.</p></div>
              : <div className="table-scroll"><table><caption className="sr-only">Draft score register for enrolled students, including current revision and save action</caption><thead><tr><th scope="col">Enrollment / student</th><th scope="col">Draft score</th><th scope="col">Revision</th><th scope="col">History</th><th scope="col">Save</th><th scope="col">History</th></tr></thead><tbody>
                {scoreItems.map(entry => {
                  const identity = identityLoadedOffering === loadedOffering
                    ? identityItems.find(item => item.enrollmentId === entry.enrollmentId)?.student
                    : null;
                  return <tr key={entry.enrollmentId}>
                    <td><b>{identity?.displayName || entry.enrollmentId}</b><small>{entry.enrollmentId}</small></td>
                    <td><input type="number" min="0" max={scoreMaxScore} step="any" aria-label={"Draft score for " + entry.enrollmentId} value={scoreDrafts[entry.enrollmentId] ?? ""} onChange={event => setScoreDrafts(current => ({ ...current, [entry.enrollmentId]: event.target.value }))} disabled={Boolean(scoreSavingEnrollmentId)}/></td>
                    <td>{entry.revision} · {entry.status}</td>
                    <td><button type="button" className="text-button" disabled={Boolean(scoreSavingEnrollmentId) || !scoreDrafts[entry.enrollmentId]?.trim()} aria-label={"Save draft score for enrollment " + entry.enrollmentId} onClick={() => void saveDraftScore(entry)}>{scoreSavingEnrollmentId === entry.enrollmentId ? "Saving…" : "Save draft"}</button></td>
                    <td><button type="button" className="text-button" disabled={Boolean(scoreHistoryLoadingId)} aria-expanded={scoreHistoryExpandedId === entry.enrollmentId} onClick={() => void loadScoreHistory(entry.enrollmentId)}>{scoreHistoryLoadingId === entry.enrollmentId ? "Loading…" : scoreHistoryExpandedId === entry.enrollmentId ? "Hide history" : "View history"}</button></td>
                  </tr>;
                })}
              </tbody></table></div>}
            {scoreHistoryMessage && <div className="alert" role="status">{scoreHistoryMessage}</div>}
            {scoreHistoryExpandedId && <section className="panel" aria-label="Score revision history">
              <h3>Score history · {scoreHistoryExpandedId}</h3>
              {(scoreHistory[scoreHistoryExpandedId] ?? []).length === 0
                ? <p className="muted">No saved score revisions are recorded for this enrollment.</p>
                : <ol className="timeline">{scoreHistory[scoreHistoryExpandedId].map(item => <li key={item._id}>
                    <b>Revision {item.revision}: {item.score} / {scoreMaxScore}</b>
                    <p>{item.previousScore === null ? "Initial score entry" : "Changed from " + item.previousScore + " to " + item.score}</p>
                    <small>{item.actorSubjectId} · {new Date(item.occurredAt).toLocaleString()}</small>
                  </li>)}</ol>}
            </section>}
            {scoreMessage && <div className="alert" role="status">{scoreMessage}</div>}
            <div className="inline-note">Each save is tenant-scoped, bounded by the assessment maximum, tied to the active enrollment, protected by an optimistic revision and written with its audit event in one transaction. These are draft scores only; calculation, moderation and publication remain separate workflows.</div>
          </div>
          {scoreHistoryExpandedEnrollmentId && <section className="panel" aria-label="Immutable score revision history">
            <div className="panel-head"><div><h3>Score revision history</h3><p>Enrollment {scoreHistoryExpandedEnrollmentId}</p></div><button type="button" className="text-button" onClick={() => setScoreHistoryExpandedEnrollmentId("")}>Close history</button></div>
            {(scoreHistory[scoreHistoryExpandedEnrollmentId] ?? []).length === 0
              ? <p className="muted">No score revisions have been recorded for this enrollment.</p>
              : <div className="table-scroll"><table><caption className="sr-only">Immutable score revision history with previous and new values and trusted actor</caption><thead><tr><th scope="col">Revision</th><th scope="col">Previous</th><th scope="col">New score</th><th scope="col">Recorded by</th><th scope="col">Recorded at</th></tr></thead><tbody>
                {(scoreHistory[scoreHistoryExpandedEnrollmentId] ?? []).map(item => <tr key={item._id}><td>{item.revision}</td><td>{item.previousScore === null ? "Initial entry" : item.previousScore}</td><td>{item.score}</td><td>{item.actorSubjectId}</td><td>{new Date(item.occurredAt).toLocaleString()}</td></tr>)}
              </tbody></table></div>}
          </section>}
          {scoreHistoryMessage && <div className="alert" role="status">{scoreHistoryMessage}</div>}
          <div className="inline-note">Student names are loaded only after the separate identity permission is granted and only through explicit, active enrollment-to-student links. No identity is inferred from enrollment IDs.</div>
        </section>
        <section id="gradebook-panel-moderation" role="tabpanel" aria-labelledby="gradebook-tab-moderation" tabIndex={0} className="panel" hidden={activeTab !== "moderation"}>
          <div className="panel-head"><div><h2>Independent assessment moderation</h2><p>Only a reviewer other than the submitter may approve or return a submitted assessment.</p></div><span className="pill"><i/>API connected</span></div>
          {!loadedOffering && <p className="muted">Load an active course offering to view its moderation queue.</p>}
          {loadedOffering && items.filter(item => item.status === "submitted").length === 0 && <p className="muted">No assessments are currently awaiting moderation in this offering.</p>}
          {items.filter(item => item.status === "submitted").map(item => (
            <article className="panel" key={item._id}>
              <div className="panel-head"><div><h3>{item.name}</h3><p>{item.weightPercentage}% · Maximum score {item.maxScore} · Submitted assessment</p></div><span className="pill amber"><i/>Awaiting review</span></div>
              <label className="gradebook-moderation-label" htmlFor={"gradebook-moderation-note-" + item._id}>Reviewer note (required to return; 10–2000 characters)</label>
              <textarea className="gradebook-moderation-note" id={"gradebook-moderation-note-" + item._id} rows={3} maxLength={2000} value={moderationNotes[item._id] ?? ""} onChange={event => setModerationNotes(current => ({ ...current, [item._id]: event.target.value }))} disabled={Boolean(moderationSavingId)} />
              <div className="row-actions">
                <button type="button" className="btn primary" disabled={Boolean(moderationSavingId)} aria-label={"Approve assessment " + item.name + " (" + item._id + ")"} onClick={() => void decideModeration(item, "approve")}>{moderationSavingId === item._id ? "Saving…" : "Approve assessment"}</button>
                <button type="button" className="btn secondary" disabled={Boolean(moderationSavingId)} aria-label={"Return assessment " + item.name + " (" + item._id + ") for correction"} onClick={() => void decideModeration(item, "return")}>Return for correction</button>
                <button type="button" className="text-button" disabled={moderationHistoryLoadingId === item._id} onClick={() => void loadModerationHistory(item)}>{moderationHistoryLoadingId === item._id ? "Loading history…" : "View decision history"}</button>
              </div>
            </article>
          ))}
          {items.filter(item => item.status === "rejected").map(item => (
            <article className="panel" key={item._id}>
              <div className="panel-head"><div><h3>{item.name}</h3><p>Returned for correction · the original submitter may reopen this assessment.</p></div><span className="pill amber"><i/>Returned</span></div>
              <label className="gradebook-moderation-label" htmlFor={"gradebook-reopen-reason-" + item._id}>Reopening reason (10–2000 characters)</label>
              <textarea className="gradebook-moderation-note" id={"gradebook-reopen-reason-" + item._id} rows={3} maxLength={2000} value={moderationNotes[item._id] ?? ""} onChange={event => setModerationNotes(current => ({ ...current, [item._id]: event.target.value }))} disabled={Boolean(moderationSavingId)} />
              <div className="button-row">
                <button type="button" className="btn primary" disabled={Boolean(moderationSavingId)} aria-label={"Reopen returned assessment " + item.name + " (" + item._id + ")"} onClick={() => void reopenReturnedAssessment(item)}>Reopen for correction</button>
                <button type="button" className="text-button" disabled={moderationHistoryLoadingId === item._id} onClick={() => void loadModerationHistory(item)}>View decision history</button>
              </div>
            </article>
          ))}
          {items.filter(item => item.status === "approved").map(item => (
            <article className="panel" key={item._id}>
              <div className="panel-head"><div><h3>{item.name}</h3><p>Approved · eligible for separate authorized publication.</p></div><button type="button" className="btn primary" disabled={Boolean(moderationSavingId)} aria-label={"Publish approved assessment " + item.name + " (" + item._id + ")"} onClick={() => void publishApprovedAssessment(item)}>{moderationSavingId === item._id ? "Publishing…" : "Publish assessment"}</button><button type="button" className="text-button" disabled={moderationHistoryLoadingId === item._id} onClick={() => void loadModerationHistory(item)}>View decision history</button></div>
            </article>
          ))}
          {moderationHistoryExpandedId && <section className="panel" aria-label="Immutable moderation decision history">
            <div className="panel-head"><div><h3>Decision history</h3><p>Assessment {moderationHistoryExpandedId}</p></div><button type="button" className="text-button" onClick={() => setModerationHistoryExpandedId("")}>Close history</button></div>
            {(moderationHistory[moderationHistoryExpandedId] ?? []).length === 0
              ? <p className="muted">No moderation decisions have been recorded.</p>
              : <ul>{moderationHistory[moderationHistoryExpandedId].map(entry => <li key={entry._id}>
                  <b>{entry.decision === "approved" ? "Approved" : entry.decision === "returned" ? "Returned for correction" : "Reopened for correction"}</b>
                  <span> · {new Date(entry.createdAt).toLocaleString()} · Reviewer {entry.actorSubjectId}</span>
                  {entry.note && <p>{entry.note}</p>}
                </li>)}</ul>}
          </section>}
          {moderationMessage && <div className="alert" role="status">{moderationMessage}</div>}
          <div className="inline-note">The API enforces independent reviewer separation, expected revision, tenant scope and immutable decision history. Only the original submitter may reopen returned work; publication remains a separate workflow.</div>
        </section>
        <section id="gradebook-panel-grading" role="tabpanel" aria-labelledby="gradebook-tab-grading" tabIndex={0} className="panel" hidden={activeTab !== "grading"}>
          <div className="panel-head"><div><h2>Institutional grading schemes</h2><p>Immutable, course-offering-bound grading scales. No institutional default is seeded.</p></div><span className="pill green"><i/>Version registry connected</span></div>
          <div className="row-actions">
            <button type="button" className="btn primary" disabled={!loadedOffering || schemesLoading || schemesSaving} onClick={() => void loadGradingSchemes()}>{schemesLoading ? "Loading…" : "Load scheme versions"}</button>
            {gradingSchemes.some(item => item.status === "active") && <span className="pill green">One active version</span>}
          </div>
          {schemesMessage && <div className="alert" role="status">{schemesMessage}</div>}
          <form onSubmit={createGradingScheme}>
            <div className="form-grid">
              <label>New grading scheme name<input required minLength={1} maxLength={120} value={gradingSchemeName} onChange={event => setGradingSchemeName(event.target.value)} placeholder="Institutional undergraduate scale"/></label>
              <label className="wide-field">Grade bands (JSON)<textarea required rows={7} value={gradeBandsJson} onChange={event => setGradeBandsJson(event.target.value)} placeholder={'[{"grade":"F","minimumPercentage":0,"gradePoint":0},{"grade":"A","minimumPercentage":80,"gradePoint":4}]'} spellCheck={false}/></label>
            </div>
            <div className="form-actions"><button className="btn primary" disabled={!loadedOffering || schemesSaving || !gradingSchemeName.trim()}>{schemesSaving ? "Saving…" : "Create immutable draft version"}</button></div>
          </form>
          <div className="table-scroll">
            <table className="data-table">
              <caption>Immutable grading scheme versions for course offering {loadedOffering}</caption>
              <thead><tr><th scope="col">Version</th><th scope="col">Scheme</th><th scope="col">Status</th><th scope="col">Grade bands</th><th scope="col">Lifecycle</th></tr></thead>
              <tbody>{gradingSchemes.length === 0
                ? <tr><td colSpan={5}>No grading scheme versions loaded. Load the register or create a draft.</td></tr>
                : gradingSchemes.map(scheme => <tr key={scheme.gradingSchemeId}>
                  <td>v{scheme.version}</td><td>{scheme.name}</td>
                  <td><span className={"pill " + (scheme.status === "active" ? "green" : scheme.status === "draft" ? "amber" : "")}>{scheme.status.toUpperCase()}</span></td>
                  <td>{scheme.bands.map(band => band.grade + " ≥ " + band.minimumPercentage + "% (" + band.gradePoint + ")").join(" · ")}</td>
                  <td>{scheme.status === "draft"
                    ? <button type="button" className="text-button" disabled={schemesSaving} onClick={() => void changeGradingSchemeStatus(scheme, "activate")}>Activate</button>
                    : scheme.status === "active"
                      ? <button type="button" className="text-button" disabled={schemesSaving} onClick={() => void changeGradingSchemeStatus(scheme, "retire")}>Retire</button>
                      : <span className="muted">Immutable</span>}</td>
                </tr>)}</tbody>
            </table>
          </div>
          <div className="inline-note">Versions are immutable. Activation retires the previous active version atomically; retired versions cannot be edited or reactivated. Effective academic-period rules and mapping percentages to letter grades/GPA remain separate governed work.</div>
        </section>
        <section id="gradebook-panel-results" role="tabpanel" aria-labelledby="gradebook-tab-results" tabIndex={0} className="panel" hidden={activeTab !== "results"}>
          <div className="panel-head"><div><h2>Weighted course results</h2><p>Calculated only from published assessments, their approved saved scores and the trusted active enrollment roster.</p></div><span className="pill green"><i/>{courseResults?.gradingScheme ? "Active scheme mapping" : "Calculation API connected"}</span></div>
          <div className="row-actions">
            <button type="button" className="btn primary" disabled={!loadedOffering || resultsLoading} onClick={() => void loadCourseResults()}>{resultsLoading ? "Calculating…" : "Calculate / refresh results"}</button>
            {courseResults && resultsLoadedOffering === loadedOffering && <span className="muted">{courseResults.assessmentCount} published assessments · {courseResults.items.length} active enrollments</span>}
          </div>
          {resultsMessage && <div className="alert" role="status">{resultsMessage}</div>}
          {courseResults && resultsLoadedOffering === loadedOffering && <div className="table-scroll">
            <table className="data-table">
              <caption>Weighted results for course offering {courseResults.courseOfferingId}</caption>
              <thead><tr><th scope="col">Enrollment identifier</th><th scope="col">Weighted percentage</th>{courseResults.gradingScheme && <><th scope="col">Grade</th><th scope="col">Grade points</th></>}</tr></thead>
              <tbody>{courseResults.items.map(item => <tr key={item.enrollmentId}>
                <td>{item.enrollmentId}</td><td>{item.weightedPercentage.toFixed(2)}%</td>
                {courseResults.gradingScheme && <><td>{item.grade}</td><td>{item.gradePoint?.toFixed(2)}</td></>}
              </tr>)}</tbody>
            </table>
          </div>}
          <div className="inline-note">This calculation is a live preview, not an immutable official result. When a course-offering scheme is ACTIVE, each percentage is mapped to the highest threshold not exceeding that percentage and the exact scheme version is identified. Without an active scheme, only percentages are returned. No student name, student number or inferred identity is returned. Institutional result release is a separate governed action; no default grading scale is assumed.</div>
          <div className="panel">
            <div className="panel-head"><div><h3>Immutable result snapshots</h3><p>Freeze the exact published assessment set, roster result rows and grading-scheme version with a SHA-256 source hash.</p></div><span className="pill green"><i/>Append-only API</span></div>
            <div className="row-actions">
              <button type="button" className="btn primary" disabled={!loadedOffering || snapshotSaving} onClick={() => void createResultSnapshot()}>{snapshotSaving ? "Creating…" : "Create immutable snapshot"}</button>
              <button type="button" className="btn secondary" disabled={!loadedOffering || snapshotsLoading} onClick={() => void loadResultSnapshots()}>{snapshotsLoading ? "Loading…" : "Load snapshot history"}</button>
              {loadedOffering && snapshotsLoadedOffering === loadedOffering && <span className="muted">{resultSnapshots.length} verified snapshots</span>}
            </div>
            {snapshotsMessage && <div className="alert" role="status">{snapshotsMessage}</div>}
            {releaseMessage && <div className="alert" role="status">{releaseMessage}</div>}
            {releaseAction && <form className="form-panel" onSubmit={submitReleaseAction}>
              <div className="panel-head"><div><h3>{releaseAction.decision === "RELEASE" ? "Release official results" : releaseAction.decision === "SUPERSEDE" ? "Supersede official results" : "Revoke official result release"}</h3><p>{releaseAction.decision === "REVOKE" ? "Revocation hides this exact current release from student self-service while preserving its integrity-checked decision history." : releaseAction.decision === "SUPERSEDE" ? "This verified snapshot will replace the currently active institutional release. The prior event remains linked in the append-only history." : "This verified snapshot will be released only after the server confirms current active enrollments and their explicit student identity links."}</p></div><button type="button" className="close" disabled={releaseSaving} onClick={() => {setReleaseAction(null);setReleaseReason("");pendingReleaseIntentRef.current = null;}}>×</button></div>
              <label>{releaseAction.decision === "REVOKE" ? "Revocation reason" : releaseAction.decision === "SUPERSEDE" ? "Supersession reason" : "Release approval reason"} (5–2000 characters)<textarea required minLength={5} maxLength={2000} rows={3} value={releaseReason} onChange={event => {setReleaseReason(event.target.value); if (pendingReleaseIntentRef.current) { try { pendingReleaseIntentRef.current = {...pendingReleaseIntentRef.current, reason: event.target.value, idempotencyKey: createReleaseIdempotencyKey()}; } catch { setReleaseMessage("Secure idempotency key generation is unavailable in this browser."); } }}} placeholder="Record the institutional approval, correction, or revocation reason."/></label>
              <div className="form-actions"><button type="button" className="btn secondary" disabled={releaseSaving} onClick={() => {setReleaseAction(null);setReleaseReason("");pendingReleaseIntentRef.current = null;}}>Cancel</button><button type="submit" className="btn primary" disabled={releaseSaving || releaseReason.trim().length < 5}>{releaseSaving ? "Saving…" : releaseAction.decision === "RELEASE" ? "Confirm release" : releaseAction.decision === "SUPERSEDE" ? "Confirm supersession" : "Confirm revocation"}</button></div>
            </form>}
            {loadedOffering && snapshotsLoadedOffering === loadedOffering && <div className="table-scroll">
              <table className="data-table">
                <caption>Integrity-verified result snapshots for course offering {loadedOffering}</caption>
                <thead><tr><th scope="col">Snapshot</th><th scope="col">Created</th><th scope="col">Creator</th><th scope="col">Source</th><th scope="col">Captured rows</th><th scope="col">SHA-256 source hash</th><th scope="col">Official release</th></tr></thead>
                <tbody>{resultSnapshots.length === 0
                  ? <tr><td colSpan={7}>No immutable snapshots are recorded for this course offering.</td></tr>
                  : resultSnapshots.map(snapshot => {
                    const activeRelease = releasedCourseResults?.status === "RELEASED" &&
                      releasedCourseResults.snapshot?.snapshotId === snapshot.snapshotId;
                    return <tr key={snapshot.snapshotId}>
                    <td><code>{snapshot.snapshotId}</code></td>
                    <td>{new Date(snapshot.createdAt).toLocaleString()}</td>
                    <td>{snapshot.createdBy}</td>
                    <td>{snapshot.assessmentCount} assessments · {snapshot.gradingScheme ? snapshot.gradingScheme.name + " v" + snapshot.gradingScheme.version : "Percentage only"}</td>
                    <td><details><summary>{snapshot.items.length} enrolments</summary>
                      <table className="data-table"><caption>Result rows captured in snapshot {snapshot.snapshotId}</caption><thead><tr><th scope="col">Enrollment</th><th scope="col">Percentage</th>{snapshot.gradingScheme && <><th scope="col">Grade</th><th scope="col">Points</th></>}</tr></thead>
                        <tbody>{snapshot.items.map(item => <tr key={item.enrollmentId}><td>{item.enrollmentId}</td><td>{item.weightedPercentage.toFixed(2)}%</td>{snapshot.gradingScheme && <><td>{item.grade}</td><td>{item.gradePoint?.toFixed(2)}</td></>}</tr>)}</tbody>
                      </table>
                    </details></td>
                    <td><code>{snapshot.sourceHash}</code></td>
                    <td>{activeRelease ? <><span className="pill green">Currently released</span><button type="button" className="text-button" disabled={releaseSaving} aria-label={"Revoke results release for snapshot " + snapshot.snapshotId} onClick={() => beginReleaseAction(snapshot, "REVOKE")}>Revoke</button></> :
                      releasedCourseResults?.status === "RELEASED" && releaseStateLoadedOffering === loadedOffering
                        ? <button type="button" className="text-button" disabled={releaseSaving || releaseStateLoadedOffering !== loadedOffering} aria-label={"Supersede current results with snapshot " + snapshot.snapshotId} onClick={() => beginReleaseAction(snapshot, "SUPERSEDE")}>Supersede with this snapshot</button>
                        : <button type="button" className="text-button" disabled={releaseSaving || releaseStateLoadedOffering !== loadedOffering} aria-label={"Release results to students from snapshot " + snapshot.snapshotId} onClick={() => beginReleaseAction(snapshot, "RELEASE")}>Release to students</button>}</td>
                  </tr>;})}</tbody>
              </table>
            </div>}
            {snapshotsHasMore && snapshotsNextCursor && <div className="form-actions"><button type="button" className="btn secondary" disabled={snapshotsLoading} onClick={() => void loadResultSnapshots(loadedOffering, snapshotsNextCursor, true)}>{snapshotsLoading ? "Loading…" : "Load older snapshots"}</button></div>}
            <section className="panel">
              <div className="panel-head"><div><h3>Institutional release state</h3><p>The effective release is derived from the latest verified event and immutable snapshot.</p></div><button type="button" className="btn secondary" disabled={!loadedOffering || releaseLoading} onClick={() => void loadCourseResultReleases()}>{releaseLoading ? "Verifying…" : "Verify release state & history"}</button></div>
              {releaseStateLoadedOffering === loadedOffering && releasedCourseResults && <p className="inline-note">Current state: <strong>{releasedCourseResults.status.replaceAll("_", " ")}</strong>{releasedCourseResults.releaseVersion ? " · release version " + releasedCourseResults.releaseVersion : ""}{releasedCourseResults.releasedAt ? " · " + new Date(releasedCourseResults.releasedAt).toLocaleString() : ""}</p>}
              {releaseHistoryLoadedOffering === loadedOffering && <div className="table-scroll"><table className="data-table">
                <caption>Append-only result-release decisions for {loadedOffering}</caption>
                <thead><tr><th scope="col">Decision event</th><th scope="col">Snapshot</th><th scope="col">Decision</th><th scope="col">Actor</th><th scope="col">Recorded</th><th scope="col">Reason</th><th scope="col">Integrity hash</th></tr></thead>
                <tbody>{releaseHistory.length === 0 ? <tr><td colSpan={7}>No institutional release decisions have been recorded.</td></tr> : releaseHistory.map(item => <tr key={item.releaseEventId}>
                  <td><code>{item.releaseEventId}</code></td><td><code>{item.snapshotId}</code></td>
                  <td><span className={"pill " + (item.eventType === "RELEASE" ? "green" : item.eventType === "REVOKE" ? "amber" : "")}>{item.eventType}</span></td>
                  <td>{item.actorSubjectId}</td><td>{new Date(item.occurredAt).toLocaleString()}</td><td>{item.reason}</td><td><code>{item.integrityHash}</code></td>
                </tr>)}</tbody>
              </table></div>}
              {releaseHistoryHasMore && releaseHistoryNextCursor && <div className="form-actions"><button type="button" className="btn secondary" disabled={releaseLoading} onClick={() => void loadCourseResultReleases(loadedOffering, releaseHistoryNextCursor, true)}>{releaseLoading ? "Loading…" : "Load older release decisions"}</button></div>}
            </section>
            <div className="inline-note">Snapshots are append-only and cannot be edited or deleted. Decision history is append-only. Every event is linked to its predecessor and protected by an integrity hash. A supersession points to a new immutable snapshot; revocation targets the exact current release. Student visibility is derived from the effective release state, never from draft or superseded snapshots.</div>
          </div>
        </section>
      </>}
    </div>
  );
}
