import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { isAssessmentList, isCourseOfferingList, isEnrollmentRoster, isEnrollmentIdentityProjection, isAssessmentEntryList, isSavedScoreEntry, isModerationHistoryList, type Assessment, type CourseOfferingOption, type EnrollmentRosterEntry, type EnrollmentIdentityEntry, type GradebookScoreEntry, type GradebookModerationHistoryEntry } from "./gradebook-contract.mjs";
import { buildGradeAssessmentPayload } from "./gradebook-assessment-input.mjs";
import { filterGradebookAssessments, type AssessmentStatusFilter } from "./gradebook-register-filter.mjs";
import { GRADEBOOK_TABS, getNextGradebookTabIndex, type GradebookTabId } from "./gradebook-tabs.mjs";
import { isCourseResults, type CourseResults } from "./gradebook-results-contract.mjs";
import { buildCourseGradingSchemePayload, isCourseGradingScheme, isCourseGradingSchemeList, type CourseGradingScheme } from "./gradebook-course-scheme-contract.mjs";

type ApiRequest = <T>(path: string, init?: RequestInit) => Promise<T>;

export default function GradebookWorkspace({ request }: { request: ApiRequest }) {
  const loadSequence = useRef(0);
  const offeringLoadSequence = useRef(0);
  const rosterLoadSequence = useRef(0);
  const identityLoadSequence = useRef(0);
  const scoreLoadSequence = useRef(0);
  const resultsLoadSequence = useRef(0);
  const gradingSchemeLoadSequence = useRef(0);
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
  const [selectedScoreAssessmentId, setSelectedScoreAssessmentId] = useState("");
  const [scoreItems, setScoreItems] = useState<GradebookScoreEntry[]>([]);
  const [scoreMaxScore, setScoreMaxScore] = useState(0);
  const [scoreLoadedOffering, setScoreLoadedOffering] = useState("");
  const [scoreLoadedAssessment, setScoreLoadedAssessment] = useState("");
  const [scoreLoading, setScoreLoading] = useState(false);
  const [scoreSavingEnrollmentId, setScoreSavingEnrollmentId] = useState("");
  const [scoreMessage, setScoreMessage] = useState("");
  const [scoreDrafts, setScoreDrafts] = useState<Record<string, string>>({});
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
  const [gradingSchemes, setGradingSchemes] = useState<CourseGradingScheme[]>([]);
  const [gradingSchemesLoadedOffering, setGradingSchemesLoadedOffering] = useState("");
  const [gradingSchemesLoading, setGradingSchemesLoading] = useState(false);
  const [gradingSchemeSaving, setGradingSchemeSaving] = useState(false);
  const [gradingSchemeMessage, setGradingSchemeMessage] = useState("");
  const [gradingSchemeName, setGradingSchemeName] = useState("");
  const [gradingSchemeBands, setGradingSchemeBands] = useState("");
  const [gradingSchemeRetirementReason, setGradingSchemeRetirementReason] = useState("");

  const totalWeight = items.reduce((sum, item) => sum + item.weightPercentage, 0);
  const remainingWeight = Math.max(0, 100 - totalWeight);
  const canOpen = Math.abs(totalWeight - 100) <= 0.000001 && items.some(item => item.status === "draft");
  const definitionsLocked = items.some(item => item.status !== "draft");

  const visibleAssessments = filterGradebookAssessments(items, assessmentQuery, assessmentStatus);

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
    void loadOfferings();
    return () => { offeringLoadSequence.current += 1; loadSequence.current += 1; rosterLoadSequence.current += 1; identityLoadSequence.current += 1; scoreLoadSequence.current += 1; resultsLoadSequence.current += 1; gradingSchemeLoadSequence.current += 1; };
  }, []);

  function selectOffering(nextOfferingId: string) {
    if (nextOfferingId !== offeringId) {
      loadSequence.current += 1;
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
      scoreLoadSequence.current += 1;
      resultsLoadSequence.current += 1;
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
      setGradingSchemeMessage("Load an active course offering before viewing grading schemes.");
      return false;
    }
    const sequence = ++gradingSchemeLoadSequence.current;
    setGradingSchemesLoading(true);
    setGradingSchemeMessage("");
    try {
      const result: unknown = await request<unknown>(
        "/academic/gradebook/offerings/" + encodeURIComponent(normalized) + "/grading-schemes"
      );
      if (sequence !== gradingSchemeLoadSequence.current) return false;
      if (!isCourseGradingSchemeList(result, normalized)) throw new Error("INVALID_RESPONSE");
      setGradingSchemes(result.items);
      setGradingSchemesLoadedOffering(normalized);
      return true;
    } catch (error) {
      if (sequence !== gradingSchemeLoadSequence.current) return false;
      setGradingSchemes([]);
      setGradingSchemesLoadedOffering("");
      setGradingSchemeMessage(error instanceof Error && error.message === "AUTH"
        ? "Your account cannot read grading schemes for this course offering."
        : "Grading schemes could not be loaded. Verify access and refresh the course offering.");
      return false;
    } finally {
      if (sequence === gradingSchemeLoadSequence.current) setGradingSchemesLoading(false);
    }
  }

  async function createGradingScheme(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!loadedOffering) return;
    let payload: ReturnType<typeof buildCourseGradingSchemePayload>;
    try {
      payload = buildCourseGradingSchemePayload(gradingSchemeName, gradingSchemeBands);
    } catch (error) {
      setGradingSchemeMessage(error instanceof Error ? error.message : "The grading scheme definition is invalid.");
      return;
    }
    setGradingSchemeSaving(true);
    setGradingSchemeMessage("");
    try {
      const result: unknown = await request<unknown>(
        "/academic/gradebook/offerings/" + encodeURIComponent(loadedOffering) + "/grading-schemes",
        { method: "POST", body: JSON.stringify(payload) }
      );
      if (!isCourseGradingScheme(result, loadedOffering)) throw new Error("INVALID_RESPONSE");
      const refreshed = await loadGradingSchemes(loadedOffering);
      setGradingSchemeName("");
      setGradingSchemeBands("");
      setGradingSchemeMessage(refreshed
        ? "Immutable draft grading scheme version " + result.version + " created."
        : "The grading scheme was created, but the register could not be refreshed.");
    } catch (error) {
      setGradingSchemeMessage(error instanceof Error && error.message === "AUTH"
        ? "You do not have permission to create a grading scheme."
        : "The grading scheme could not be created. Refresh and retry; concurrent version creation may require a reload.");
    } finally {
      setGradingSchemeSaving(false);
    }
  }

  async function activateGradingScheme(scheme: CourseGradingScheme) {
    if (!loadedOffering || scheme.status !== "draft") return;
    if (!window.confirm("Activate version " + scheme.version + " for this course offering? The current active version, if any, will be retired atomically.")) return;
    setGradingSchemeSaving(true);
    setGradingSchemeMessage("");
    try {
      const result: unknown = await request<unknown>(
        "/academic/gradebook/offerings/" + encodeURIComponent(loadedOffering) +
          "/grading-schemes/" + encodeURIComponent(scheme._id) + "/activate",
        { method: "POST" }
      );
      if (!result || typeof result !== "object" ||
          (result as { schemeId?: unknown }).schemeId !== scheme._id ||
          (result as { courseOfferingId?: unknown }).courseOfferingId !== loadedOffering ||
          (result as { status?: unknown }).status !== "active" ||
          typeof (result as { activatedAt?: unknown }).activatedAt !== "string" ||
          !Number.isFinite(Date.parse((result as { activatedAt: string }).activatedAt))) throw new Error("INVALID_RESPONSE");
      const refreshed = await loadGradingSchemes(loadedOffering);
      setCourseResults(null);
      setResultsLoadedOffering("");
      setResultsMessage("");
      setGradingSchemeMessage(refreshed
        ? "Grading scheme version " + scheme.version + " activated. The previous active version was retired."
        : "The scheme was activated, but the register could not be refreshed.");
    } catch {
      setGradingSchemeMessage("The draft grading scheme could not be activated. Refresh the register and retry.");
    } finally {
      setGradingSchemeSaving(false);
    }
  }

  async function retireGradingScheme(scheme: CourseGradingScheme) {
    if (!loadedOffering || scheme.status !== "active") return;
    const reason = gradingSchemeRetirementReason.trim();
    if (reason.length < 10 || reason.length > 2000) {
      setGradingSchemeMessage("A retirement reason between 10 and 2000 characters is required.");
      return;
    }
    if (!window.confirm("Retire the active grading scheme for this course offering? Existing snapshots will retain their original scheme provenance.")) return;
    setGradingSchemeSaving(true);
    setGradingSchemeMessage("");
    try {
      const result: unknown = await request<unknown>(
        "/academic/gradebook/offerings/" + encodeURIComponent(loadedOffering) +
          "/grading-schemes/" + encodeURIComponent(scheme._id) + "/retire",
        { method: "POST", body: JSON.stringify({ reason, expectedUpdatedAt: scheme.updatedAt }) }
      );
      if (!result || typeof result !== "object" ||
          (result as { schemeId?: unknown }).schemeId !== scheme._id ||
          (result as { courseOfferingId?: unknown }).courseOfferingId !== loadedOffering ||
          (result as { status?: unknown }).status !== "retired" ||
          typeof (result as { retiredAt?: unknown }).retiredAt !== "string" ||
          !Number.isFinite(Date.parse((result as { retiredAt: string }).retiredAt))) throw new Error("INVALID_RESPONSE");
      const refreshed = await loadGradingSchemes(loadedOffering);
      setGradingSchemeRetirementReason("");
      setCourseResults(null);
      setResultsLoadedOffering("");
      setResultsMessage("");
      setGradingSchemeMessage(refreshed
        ? "The active grading scheme was retired. Results will return to percentage-only until a new version is activated."
        : "The scheme was retired, but the register could not be refreshed.");
    } catch {
      setGradingSchemeMessage("The active grading scheme could not be retired. Verify the reason and current revision, then refresh.");
    } finally {
      setGradingSchemeSaving(false);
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
      setResultsMessage("Weighted results calculated from published assessments and the current active enrollment roster.");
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

  async function saveDraftScore(entry: GradebookScoreEntry) {
    const targetOffering = scoreLoadedOffering;
    const targetAssessment = scoreLoadedAssessment;
    if (!targetOffering || !targetAssessment || targetOffering !== loadedOffering || targetAssessment !== selectedScoreAssessmentId) {
      setScoreMessage("Refresh the score register before saving.");
      return;
    }
    const raw = scoreDrafts[entry.enrollmentId] ?? "";
    const score = raw.trim() === "" ? Number.NaN : Number(raw);
    if (!Number.isFinite(score) || score < 0 || score > scoreMaxScore) {
      setScoreMessage("Enter a finite score from 0 to " + scoreMaxScore + " for " + entry.enrollmentId + ".");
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
        { method: "PUT", body: JSON.stringify({ score, expectedRevision: entry.revision }) }
      );
      if (sequence !== scoreLoadSequence.current) return;
      if (!isSavedScoreEntry(result, targetOffering, targetAssessment, entry.enrollmentId, scoreMaxScore)) {
        throw new Error("INVALID_RESPONSE");
      }
      setScoreItems(current => current.map(item => item.enrollmentId === entry.enrollmentId
        ? { ...item, score: result.score, revision: result.revision, status: "draft", updatedAt: result.updatedAt }
        : item));
      setScoreDrafts(current => ({ ...current, [entry.enrollmentId]: String(result.score) }));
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
      await request<Assessment>(
        "/academic/gradebook/offerings/" + encodeURIComponent(loadedOffering) + "/assessments",
        {
          method: "POST",
          body: JSON.stringify(payload)
        }
      );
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
    setSaving(true);
    setMessage("");
    try {
      await request(
        "/academic/gradebook/offerings/" + encodeURIComponent(loadedOffering) +
          "/assessments/" + encodeURIComponent(assessment._id) + "/open",
        { method: "POST" }
      );
      const refreshed = await loadAssessments(loadedOffering);
      setMessage(refreshed ? "Assessment opened." : "Assessment was opened, but the register could not be refreshed. Use Refresh before continuing.");
    } catch (error) {
      setMessage(error instanceof Error && error.message === "AUTH"
        ? "You do not have permission to open this assessment."
        : "Assessment could not be opened. Confirm the total assessment weight is exactly 100% and refresh the course offering.");
    } finally {
      setSaving(false);
    }
  }

  async function submitAssessment(assessment: Assessment) {
    if (!loadedOffering || assessment.status !== "open") return;
    if (!window.confirm("Submit " + assessment.name + " for independent moderation? The saved scores will be locked.")) return;
    setSaving(true);
    setMessage("");
    try {
      const result: unknown = await request<unknown>(
        "/academic/gradebook/offerings/" + encodeURIComponent(loadedOffering) +
          "/assessments/" + encodeURIComponent(assessment._id) + "/submit",
        { method: "POST" }
      );
      if (!result || typeof result !== "object" ||
          (result as { assessmentId?: unknown }).assessmentId !== assessment._id ||
          (result as { status?: unknown }).status !== "submitted" ||
          !Number.isSafeInteger((result as { submittedCount?: unknown }).submittedCount) ||
          typeof (result as { submittedAt?: unknown }).submittedAt !== "string") {
        throw new Error("INVALID_RESPONSE");
      }
      const refreshed = await loadAssessments(loadedOffering);
      setMessage(refreshed
        ? "Assessment submitted for independent moderation. Saved scores are now locked."
        : "Assessment was submitted, but the register could not be refreshed. Use Refresh before continuing.");
    } catch (error) {
      setMessage(error instanceof Error && error.message === "AUTH"
        ? "You do not have permission to submit this assessment for moderation."
        : error instanceof Error && error.message === "INVALID_RESPONSE"
          ? "The submission service returned an invalid response. Refresh the assessment register."
          : "Assessment submission was rejected. Confirm every active enrollment has a saved score, then refresh and retry.");
    } finally {
      setSaving(false);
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
    setModerationSavingId(assessment._id);
    setModerationMessage("");
    try {
      const result: unknown = await request<unknown>(
        "/academic/gradebook/offerings/" + encodeURIComponent(loadedOffering) +
          "/assessments/" + encodeURIComponent(assessment._id) + "/reopen",
        {
          method: "POST",
          body: JSON.stringify({ reason, expectedUpdatedAt: assessment.updatedAt })
        }
      );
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
      setModerationMessage(error instanceof Error && error.message === "AUTH"
        ? "Only an account with the original-submitter reopening permission can reopen this assessment."
        : error instanceof Error && error.message === "INVALID_RESPONSE"
          ? "The reopening service returned an invalid response. Refresh before continuing."
          : "The assessment could not be reopened. Confirm you are its original submitter and refresh the current version.");
    } finally {
      setModerationSavingId("");
    }
  }

  async function loadModerationHistory(assessment: Assessment) {
    if (!loadedOffering) return;
    setModerationHistoryLoadingId(assessment._id);
    setModerationMessage("");
    try {
      const result: unknown = await request<unknown>(
        "/academic/gradebook/offerings/" + encodeURIComponent(loadedOffering) +
          "/assessments/" + encodeURIComponent(assessment._id) + "/moderation-history"
      );
      if (!isModerationHistoryList(result, loadedOffering, assessment._id)) throw new Error("INVALID_RESPONSE");
      setModerationHistory(current => ({ ...current, [assessment._id]: result.items }));
      setModerationHistoryExpandedId(assessment._id);
    } catch (error) {
      setModerationMessage(error instanceof Error && error.message === "AUTH"
        ? "You do not have permission to view independent moderation history."
        : "Moderation history could not be loaded. Refresh and retry.");
    } finally {
      setModerationHistoryLoadingId("");
    }
  }


  async function publishApprovedAssessment(assessment: Assessment) {
    if (!loadedOffering || assessment.status !== "approved") return;
    if (!window.confirm("Publish " + assessment.name + "? Only independently approved assessment scores will contribute to weighted course results.")) return;
    setModerationSavingId(assessment._id);
    setModerationMessage("");
    try {
      const result: unknown = await request<unknown>(
        "/academic/gradebook/offerings/" + encodeURIComponent(loadedOffering) +
          "/assessments/" + encodeURIComponent(assessment._id) + "/publish",
        { method: "POST" }
      );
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
      setModerationMessage(error instanceof Error && error.message === "AUTH"
        ? "You do not have permission to publish independently approved assessment scores."
        : "Assessment publication failed. Confirm the assessment is approved with distinct submitter and moderator attribution, then refresh.");
    } finally {
      setModerationSavingId("");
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
    setModerationSavingId(assessment._id);
    setModerationMessage("");
    try {
      const result: unknown = await request<unknown>(
        "/academic/gradebook/offerings/" + encodeURIComponent(loadedOffering) +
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
      const expectedStatus = decision === "approve" ? "approved" : "rejected";
      if (!result || typeof result !== "object" ||
          (result as { assessmentId?: unknown }).assessmentId !== assessment._id ||
          (result as { status?: unknown }).status !== expectedStatus ||
          typeof (result as { moderatedAt?: unknown }).moderatedAt !== "string" ||
          !Number.isFinite(Date.parse((result as { moderatedAt: string }).moderatedAt))) {
        throw new Error("INVALID_RESPONSE");
      }
      const refreshed = await loadAssessments(loadedOffering);
      const historyResult: unknown = await request<unknown>(
        "/academic/gradebook/offerings/" + encodeURIComponent(loadedOffering) +
          "/assessments/" + encodeURIComponent(assessment._id) + "/moderation-history"
      );
      if (isModerationHistoryList(historyResult, loadedOffering, assessment._id)) {
        setModerationHistory(current => ({ ...current, [assessment._id]: historyResult.items }));
        setModerationHistoryExpandedId(assessment._id);
      }
      setModerationNotes(current => ({ ...current, [assessment._id]: "" }));
      setModerationMessage(refreshed
        ? "Independent moderation decision recorded. Assessment status: " + expectedStatus + "."
        : "Moderation decision was recorded, but the assessment register could not be refreshed.");
    } catch (error) {
      setModerationMessage(error instanceof Error && error.message === "AUTH"
        ? "Your account lacks the independent assessment moderation permission."
        : error instanceof Error && error.message === "INVALID_RESPONSE"
          ? "The moderation service returned an invalid response. Refresh before continuing."
          : "The moderation decision was rejected. The assessment may have changed or you may be its submitter; refresh and retry.");
    } finally {
      setModerationSavingId("");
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
                <thead><tr><th>Assessment</th><th>Maximum score</th><th>Weight</th><th>Due</th><th>Status</th><th>Action</th></tr></thead>
                <tbody>{visibleAssessments.map(item => <tr key={item._id}>
                  <td><b>{item.name}</b><small>{item.description || item._id}</small></td>
                  <td>{item.maxScore}</td>
                  <td>{item.weightPercentage.toFixed(2)}%</td>
                  <td>{item.dueAt ? new Date(item.dueAt).toLocaleString() : "—"}</td>
                  <td><span className={"pill " + (item.status === "open" ? "green" : item.status === "rejected" ? "red" : "neutral")}><i/>{item.status}</span></td>
                  <td>{item.status === "draft" ? <button type="button" className="text-button" disabled={saving || !canOpen} onClick={() => void openAssessment(item)}>Open</button> : item.status === "open" ? <button type="button" className="text-button" disabled={saving} onClick={() => void submitAssessment(item)}>Submit for moderation</button> : item.status === "submitted" ? <span className="muted">Awaiting independent moderation</span> : "—"}</td>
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
            {rosterLoadedOffering === loadedOffering && <span className="form-hint">{rosterItems.length} active enrollment reference(s) · maximum 200</span>}
          </div>
          {!loadedOffering ? <div className="empty"><h3>Load a course offering first</h3><p>Select an active offering and load its assessment register before requesting the roster.</p></div>
            : rosterLoading || identityLoading ? <div className="loading" role="status">Loading authorized roster information…</div>
            : rosterMessage ? <div className="alert" role="alert">{rosterMessage}</div>
            : rosterLoadedOffering !== loadedOffering && identityLoadedOffering !== loadedOffering ? <div className="empty"><h3>Roster not loaded</h3><p>Roster access is separately permission-checked. Select Load active roster to retrieve verified enrollment references.</p></div>
            : (identityLoadedOffering === loadedOffering ? identityItems.length : rosterItems.length) === 0 ? <div className="empty"><h3>No active enrollments found</h3><p>No active enrollment references are registered for this course offering in the current tenant.</p></div>
            : <div className="table-scroll"><table><thead><tr><th>Enrollment identifier</th><th>Student identity</th><th>Score entry</th></tr></thead><tbody>
              {(identityLoadedOffering === loadedOffering ? identityItems : rosterItems.map(item => ({ enrollmentId: item.enrollmentId, student: null }))).map(item => <tr key={item.enrollmentId}>
                <td><code>{item.enrollmentId}</code></td>
                <td>{identityLoadedOffering === loadedOffering
                  ? item.student ? <span>{item.student.displayName} <small>({item.student.studentResourceId})</small></span> : <span className="pill amber">Identity link not registered</span>
                  : <span className="pill amber">Separate permission required</span>}</td>
                <td><span className="pill neutral">Use draft score register below</span></td>
              </tr>)}
            </tbody></table></div>}
          {identityMessage && <div className="alert" role="alert">{identityMessage}</div>}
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
              : <div className="table-scroll"><table><thead><tr><th>Enrollment / student</th><th>Draft score</th><th>Revision</th><th>Save</th></tr></thead><tbody>
                {scoreItems.map(entry => {
                  const identity = identityLoadedOffering === loadedOffering
                    ? identityItems.find(item => item.enrollmentId === entry.enrollmentId)?.student
                    : null;
                  return <tr key={entry.enrollmentId}>
                    <td><b>{identity?.displayName || entry.enrollmentId}</b><small>{entry.enrollmentId}</small></td>
                    <td><input type="number" min="0" max={scoreMaxScore} step="any" aria-label={"Draft score for " + entry.enrollmentId} value={scoreDrafts[entry.enrollmentId] ?? ""} onChange={event => setScoreDrafts(current => ({ ...current, [entry.enrollmentId]: event.target.value }))} disabled={Boolean(scoreSavingEnrollmentId)}/></td>
                    <td>{entry.revision} · {entry.status}</td>
                    <td><button type="button" className="text-button" disabled={Boolean(scoreSavingEnrollmentId) || !scoreDrafts[entry.enrollmentId]?.trim()} onClick={() => void saveDraftScore(entry)}>{scoreSavingEnrollmentId === entry.enrollmentId ? "Saving…" : "Save draft"}</button></td>
                  </tr>;
                })}
              </tbody></table></div>}
            {scoreMessage && <div className="alert" role="status">{scoreMessage}</div>}
            <div className="inline-note">Each save is tenant-scoped, bounded by the assessment maximum, tied to the active enrollment, protected by an optimistic revision and written with its audit event in one transaction. These are draft scores only; calculation, moderation and publication remain separate workflows.</div>
          </div>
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
                <button type="button" className="btn primary" disabled={Boolean(moderationSavingId)} onClick={() => void decideModeration(item, "approve")}>{moderationSavingId === item._id ? "Saving…" : "Approve assessment"}</button>
                <button type="button" className="btn secondary" disabled={Boolean(moderationSavingId)} onClick={() => void decideModeration(item, "return")}>Return for correction</button>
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
                <button type="button" className="btn primary" disabled={Boolean(moderationSavingId)} onClick={() => void reopenReturnedAssessment(item)}>Reopen for correction</button>
                <button type="button" className="text-button" disabled={moderationHistoryLoadingId === item._id} onClick={() => void loadModerationHistory(item)}>View decision history</button>
              </div>
            </article>
          ))}
          {items.filter(item => item.status === "approved").map(item => (
            <article className="panel" key={item._id}>
              <div className="panel-head"><div><h3>{item.name}</h3><p>Approved · eligible for separate authorized publication.</p></div><button type="button" className="btn primary" disabled={Boolean(moderationSavingId)} onClick={() => void publishApprovedAssessment(item)}>{moderationSavingId === item._id ? "Publishing…" : "Publish assessment"}</button><button type="button" className="text-button" disabled={moderationHistoryLoadingId === item._id} onClick={() => void loadModerationHistory(item)}>View decision history</button></div>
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
          <div className="panel-head"><div><h2>Institutional grading schemes</h2><p>Versioned, course-offering-bound grading scales are explicitly defined and governed by the institution.</p></div><span className="pill green"><i/>API connected</span></div>
          <div className="row-actions">
            <button type="button" className="btn secondary" disabled={!loadedOffering || gradingSchemesLoading} onClick={() => void loadGradingSchemes()}>{gradingSchemesLoading ? "Loading…" : "Refresh grading schemes"}</button>
            {gradingSchemesLoadedOffering === loadedOffering && <span className="muted">{gradingSchemes.length} versions · {gradingSchemes.filter(item => item.status === "active").length} active</span>}
          </div>
          <form className="panel" onSubmit={createGradingScheme}>
            <h3>Create immutable draft version</h3>
            <label htmlFor="gradebook-scheme-name">Scheme name</label>
            <input id="gradebook-scheme-name" value={gradingSchemeName} maxLength={120} onChange={event => setGradingSchemeName(event.target.value)} required disabled={!loadedOffering || gradingSchemeSaving} />
            <label htmlFor="gradebook-scheme-bands">Grade bands (one per line: grade,minimum percentage,grade point)</label>
            <textarea id="gradebook-scheme-bands" rows={5} maxLength={4000} value={gradingSchemeBands} onChange={event => setGradingSchemeBands(event.target.value)} placeholder={"F,0,0\nC,50,2\nA,80,4"} required disabled={!loadedOffering || gradingSchemeSaving} />
            <p className="muted">Enter the institution-approved scale. Use 2–20 unique grade labels and thresholds; the first threshold must be 0. No default scale is prefilled.</p>
            <button type="submit" className="btn primary" disabled={!loadedOffering || gradingSchemeSaving}>{gradingSchemeSaving ? "Saving…" : "Create draft version"}</button>
          </form>
          {gradingSchemes.length === 0 && gradingSchemesLoadedOffering === loadedOffering && <p className="muted">No grading schemes have been defined for this course offering. Create an institution-approved version above.</p>}
          {gradingSchemes.map(scheme => <article className="panel" key={scheme._id}>
            <div className="panel-head">
              <div><h3>{scheme.name} · Version {scheme.version}</h3><p>Course offering {scheme.courseOfferingId} · Updated {new Date(scheme.updatedAt).toLocaleString()}</p></div>
              <span className={"pill " + (scheme.status === "active" ? "green" : scheme.status === "retired" ? "muted" : "amber")}><i/>{scheme.status.toUpperCase()}</span>
            </div>
            <div className="table-scroll"><table className="data-table">
              <thead><tr><th scope="col">Grade</th><th scope="col">Minimum percentage</th><th scope="col">Grade point</th></tr></thead>
              <tbody>{scheme.bands.map(band => <tr key={band.grade}><td>{band.grade}</td><td>{band.minimumPercentage.toFixed(2)}%</td><td>{band.gradePoint.toFixed(2)}</td></tr>)}</tbody>
            </table></div>
            {scheme.activatedAt && <p className="muted">Activated {new Date(scheme.activatedAt).toLocaleString()}</p>}
            {scheme.retiredAt && <p className="muted">Retired {new Date(scheme.retiredAt).toLocaleString()}{scheme.retirementReason ? " · " + scheme.retirementReason : ""}</p>}
            <div className="row-actions">
              {scheme.status === "draft" && <button type="button" className="btn primary" disabled={gradingSchemeSaving} onClick={() => void activateGradingScheme(scheme)}>Activate version</button>}
              {scheme.status === "active" && <button type="button" className="btn secondary" disabled={gradingSchemeSaving} onClick={() => void retireGradingScheme(scheme)}>Retire active version</button>}
            </div>
          </article>)}
          {gradingSchemes.some(scheme => scheme.status === "active") && <div className="panel">
            <label htmlFor="gradebook-scheme-retirement-reason">Retirement reason (10–2000 characters)</label>
            <textarea id="gradebook-scheme-retirement-reason" rows={3} maxLength={2000} value={gradingSchemeRetirementReason} onChange={event => setGradingSchemeRetirementReason(event.target.value)} disabled={gradingSchemeSaving} />
            <p className="muted">Retirement is optimistic-revision guarded. Activating a replacement retires the previous active version atomically.</p>
          </div>}
          {gradingSchemeMessage && <div className="alert" role="status">{gradingSchemeMessage}</div>}
          <div className="inline-note">Schemes are immutable and scoped to this course offering. No default institutional scale is assumed. The active scheme version and its exact mapping are returned with calculated weighted results; snapshots will preserve this provenance in a later phase.</div>
        </section>
        <section id="gradebook-panel-results" role="tabpanel" aria-labelledby="gradebook-tab-results" tabIndex={0} className="panel" hidden={activeTab !== "results"}>
          <div className="panel-head"><div><h2>Weighted course results</h2><p>Calculated only from published assessments, their approved saved scores and the trusted active enrollment roster.</p></div><span className="pill green"><i/>Calculation API connected</span></div>
          <div className="row-actions">
            <button type="button" className="btn primary" disabled={!loadedOffering || resultsLoading} onClick={() => void loadCourseResults()}>{resultsLoading ? "Calculating…" : "Calculate / refresh results"}</button>
            {courseResults && resultsLoadedOffering === loadedOffering && <span className="muted">{courseResults.assessmentCount} published assessments · {courseResults.items.length} active enrollments</span>}
          </div>
          {resultsMessage && <div className="alert" role="status">{resultsMessage}</div>}
          {courseResults && resultsLoadedOffering === loadedOffering && <div className="table-scroll">
            <table className="data-table">
              <caption>Weighted results for course offering {courseResults.courseOfferingId}</caption>
              <thead><tr><th scope="col">Enrollment identifier</th><th scope="col">Weighted percentage</th>{courseResults.gradingScheme && <><th scope="col">Grade</th><th scope="col">Grade point</th></>}</tr></thead>
              <tbody>{courseResults.items.map(item => <tr key={item.enrollmentId}><td>{item.enrollmentId}</td><td>{item.weightedPercentage.toFixed(2)}%</td>{courseResults.gradingScheme && <><td>{item.grade}</td><td>{item.gradePoint?.toFixed(2)}</td></>}</tr>)}</tbody>
            </table>
          </div>}
          <div className="inline-note">This calculation is a live preview, not an immutable official result. If an active course-offering scheme exists, its exact version and institution-defined bands map the weighted percentages; otherwise results remain percentage-only. No student name, student number or inferred identity is returned. Immutable snapshots, institutional release/supersession/revocation and student result history remain separate pending workflows.</div>
        </section>
      </>}
    </div>
  );
}
