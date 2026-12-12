import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { isAcademicCourseList, type AcademicCourse } from "./course-offering-contract.mjs";
import { isCalendarList, isOrganizationList, type CalendarRecord, type OrganizationRecord } from "./academic-admin-contract.mjs";
import {
  isAcademicCurriculum,
  isAcademicCurriculumList,
  isAcademicProgram,
  isAcademicProgramList,
  type AcademicCurriculum,
  type AcademicProgram
} from "./program-curriculum-contract.mjs";

type ApiRequest = <T>(path: string, init?: RequestInit) => Promise<T>;
type LoadState = "idle" | "loading" | "ready" | "unauthorized" | "unavailable";
type RequirementDraft = { courseId: string; requirementType: "required" | "elective"; termSequence: number };
type ProgramDraft = { code: string; name: string; departmentId: string; awardLevel: string; durationTerms: number };
type CurriculumAction = { kind: "retire"; curriculum: AcademicCurriculum } | { kind: "archive"; program: AcademicProgram };

const emptyProgram: ProgramDraft = { code: "", name: "", departmentId: "", awardLevel: "bachelor", durationTerms: 6 };

export default function ProgramCurriculumWorkspace({ request }: { request: ApiRequest }) {
  const loadSequence = useRef(0);
  const curriculumSequence = useRef(0);
  const [state, setState] = useState<LoadState>("idle");
  const [programs, setPrograms] = useState<AcademicProgram[]>([]);
  const [courses, setCourses] = useState<AcademicCourse[]>([]);
  const [calendars, setCalendars] = useState<CalendarRecord[]>([]);
  const [organizations, setOrganizations] = useState<OrganizationRecord[]>([]);
  const [curricula, setCurricula] = useState<AcademicCurriculum[]>([]);
  const [curriculaState, setCurriculaState] = useState<LoadState>("idle");
  const [selectedProgramId, setSelectedProgramId] = useState("");
  const [message, setMessage] = useState("");
  const [query, setQuery] = useState("");
  const [programFormOpen, setProgramFormOpen] = useState(false);
  const [programEditing, setProgramEditing] = useState<AcademicProgram | null>(null);
  const [programDraft, setProgramDraft] = useState<ProgramDraft>(emptyProgram);
  const [saving, setSaving] = useState(false);
  const [curriculumFormOpen, setCurriculumFormOpen] = useState(false);
  const [curriculumEditing, setCurriculumEditing] = useState<AcademicCurriculum | null>(null);
  const [curriculumName, setCurriculumName] = useState("");
  const [curriculumCalendarId, setCurriculumCalendarId] = useState("");
  const [curriculumTermCode, setCurriculumTermCode] = useState("");
  const [requirements, setRequirements] = useState<RequirementDraft[]>([]);
  const [requirementCourseId, setRequirementCourseId] = useState("");
  const [requirementType, setRequirementType] = useState<"required" | "elective">("required");
  const [requirementTerm, setRequirementTerm] = useState(1);
  const [curriculumAction, setCurriculumAction] = useState<CurriculumAction | null>(null);
  const [actionReason, setActionReason] = useState("");

  const load = useCallback(async () => {
    const sequence = ++loadSequence.current;
    setState("loading");
    setMessage("");
    try {
      const [programResult, courseResult, calendarResult, rootOrganizations] = await Promise.all([
        request<unknown>("/academic/programs?status=all&limit=100"),
        request<unknown>("/academic/courses?status=all&limit=100"),
        request<unknown>("/academic/calendars?limit=100"),
        request<unknown>("/academic/organizations?status=active")
      ]);
      if (sequence !== loadSequence.current) return;
      if (!isAcademicProgramList(programResult) || !isAcademicCourseList(courseResult) ||
          !isCalendarList(calendarResult) || !isOrganizationList(rootOrganizations)) {
        throw new Error("INVALID_RESPONSE");
      }
      const allOrganizations = [...rootOrganizations] as OrganizationRecord[];
      let parents = [...rootOrganizations] as OrganizationRecord[];
      for (let depth = 0; depth < 3 && parents.length; depth += 1) {
        const childResults = await Promise.all(parents.map(parent =>
          request<unknown>("/academic/organizations?parentId=" + encodeURIComponent(parent._id) + "&status=active")
        ));
        if (sequence !== loadSequence.current) return;
        const next: OrganizationRecord[] = [];
        for (const result of childResults) {
          if (!isOrganizationList(result)) throw new Error("INVALID_ORGANIZATION_RESPONSE");
          for (const child of result) {
            if (!allOrganizations.some(existing => existing._id === child._id)) {
              allOrganizations.push(child);
              next.push(child);
            }
          }
        }
        parents = next;
      }
      setPrograms(programResult.items);
      setCourses(courseResult.items);
      setCalendars(calendarResult);
      setOrganizations(allOrganizations);
      setSelectedProgramId(current => programResult.items.some(item => item._id === current)
        ? current : programResult.items.find(item => item.status === "active")?._id ?? programResult.items[0]?._id ?? "");
      setState("ready");
    } catch (error) {
      if (sequence !== loadSequence.current) return;
      setPrograms([]);
      setCourses([]);
      setCalendars([]);
      setOrganizations([]);
      setCurricula([]);
      setState(error instanceof Error && error.message === "AUTH" ? "unauthorized" : "unavailable");
      setMessage(error instanceof Error && error.message === "AUTH"
        ? "Your tenant session or academic program/course/calendar read permissions are missing."
        : error instanceof Error && error.message.includes("INVALID")
          ? "An academic registry returned malformed data. No partial curriculum data was displayed."
          : "Academic program and curriculum reference data could not be loaded.");
    }
  }, [request]);

  const loadCurricula = useCallback(async (programId: string) => {
    const sequence = ++curriculumSequence.current;
    if (!programId) {
      setCurricula([]);
      setCurriculaState("idle");
      return;
    }
    setCurriculaState("loading");
    try {
      const result: unknown = await request<unknown>("/academic/programs/" + encodeURIComponent(programId) + "/curricula?status=all&limit=100");
      if (sequence !== curriculumSequence.current) return;
      if (!isAcademicCurriculumList(result, programId)) throw new Error("INVALID_RESPONSE");
      setCurricula(result.items);
      setCurriculaState("ready");
    } catch (error) {
      if (sequence !== curriculumSequence.current) return;
      setCurricula([]);
      setCurriculaState(error instanceof Error && error.message === "AUTH" ? "unauthorized" : "unavailable");
      setMessage(error instanceof Error && error.message === "AUTH"
        ? "Your academic.curriculum.read permission is missing."
        : "Curriculum versions could not be loaded or failed integrity validation.");
    }
  }, [request]);

  useEffect(() => {
    void load();
    return () => { loadSequence.current += 1; curriculumSequence.current += 1; };
  }, [load]);

  useEffect(() => {
    void loadCurricula(selectedProgramId);
  }, [selectedProgramId, loadCurricula]);

  const selectedProgram = programs.find(program => program._id === selectedProgramId) ?? null;
  const activeCourses = useMemo(() => courses.filter(course => course.status === "active"), [courses]);
  const activeCalendars = useMemo(() => calendars.filter(calendar => calendar.status === "published"), [calendars]);
  const departments = useMemo(() => organizations.filter(org => org.status === "active" && org.type === "department"), [organizations]);
  const selectedCalendar = activeCalendars.find(calendar => calendar._id === curriculumCalendarId);
  const availableTerms = selectedCalendar?.terms.filter(term => term.status === "scheduled" || term.status === "active") ?? [];
  const visiblePrograms = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    return programs.filter(program => [program.code, program.name, program.awardLevel, program._id].join(" ").toLocaleLowerCase().includes(normalized));
  }, [programs, query]);

  function resetProgramForm() {
    setProgramFormOpen(false);
    setProgramEditing(null);
    setProgramDraft(emptyProgram);
  }

  function beginProgramEdit(program: AcademicProgram) {
    setProgramEditing(program);
    setProgramDraft({
      code: program.code,
      name: program.name,
      departmentId: program.departmentId,
      awardLevel: program.awardLevel,
      durationTerms: program.durationTerms
    });
    setProgramFormOpen(true);
    setMessage("");
  }

  async function saveProgram(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    try {
      const payload = {
        ...programDraft,
        code: programDraft.code.trim().toUpperCase(),
        name: programDraft.name.trim(),
        ...(programEditing ? { expectedUpdatedAt: programEditing.updatedAt } : {})
      };
      const result: unknown = await request<unknown>(
        programEditing ? "/academic/programs/" + encodeURIComponent(programEditing._id) : "/academic/programs",
        { method: programEditing ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }
      );
      if (!isAcademicProgram(result)) throw new Error("INVALID_RESPONSE");
      resetProgramForm();
      await load();
      setSelectedProgramId(result._id);
      setMessage(programEditing ? "Draft academic program updated." : "Draft academic program created.");
    } catch (error) {
      setMessage(error instanceof Error && error.message === "AUTH"
        ? "Your academic.program.create/update permission is missing."
        : "The program was not saved. Verify the department, unique code and current version before retrying.");
    } finally {
      setSaving(false);
    }
  }

  async function activateProgram(program: AcademicProgram) {
    if (!window.confirm("Activate " + program.name + "? The program will become available for curriculum versioning.")) return;
    setSaving(true);
    setMessage("");
    try {
      const result: unknown = await request<unknown>("/academic/programs/" + encodeURIComponent(program._id) + "/activate", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ expectedUpdatedAt: program.updatedAt })
      });
      if (!isAcademicProgram(result) || result.status !== "active") throw new Error("INVALID_RESPONSE");
      await load();
      setSelectedProgramId(program._id);
      setMessage("Academic program activated.");
    } catch (error) {
      setMessage(error instanceof Error && error.message === "AUTH"
        ? "Your academic.program.activate permission is missing."
        : "The program was not activated. Reload and verify its current department and version.");
    } finally {
      setSaving(false);
    }
  }

  function beginArchiveProgram(program: AcademicProgram) {
    setCurriculumAction({ kind: "archive", program });
    setActionReason("");
    setMessage("");
  }

  function beginCurriculumForm(curriculum?: AcademicCurriculum) {
    setCurriculumEditing(curriculum ?? null);
    setCurriculumName(curriculum?.name ?? "");
    setCurriculumCalendarId(curriculum?.calendarId ?? activeCalendars[0]?._id ?? "");
    setCurriculumTermCode(curriculum?.termCode ?? "");
    setRequirements(curriculum?.requirements.map(item => ({
      courseId: item.courseId, requirementType: item.requirementType, termSequence: item.termSequence
    })) ?? []);
    setRequirementCourseId("");
    setRequirementType("required");
    setRequirementTerm(1);
    setCurriculumFormOpen(true);
    setMessage("");
  }

  function closeCurriculumForm() {
    setCurriculumFormOpen(false);
    setCurriculumEditing(null);
    setRequirements([]);
    setCurriculumName("");
    setCurriculumCalendarId(activeCalendars[0]?._id ?? "");
    setCurriculumTermCode("");
  }

  function addRequirement() {
    if (!requirementCourseId || requirements.some(item => item.courseId === requirementCourseId) ||
        !Number.isInteger(requirementTerm) || requirementTerm < 1 || requirementTerm > (selectedProgram?.durationTerms ?? 0)) return;
    setRequirements(current => [...current, {
      courseId: requirementCourseId, requirementType, termSequence: requirementTerm
    }]);
    setRequirementCourseId("");
  }

  async function saveCurriculum(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedProgram || selectedProgram.status !== "active" || requirements.length === 0) return;
    setSaving(true);
    setMessage("");
    try {
      const payload = {
        name: curriculumName.trim(),
        calendarId: curriculumCalendarId,
        termCode: curriculumTermCode,
        requirements: requirements.map(item => ({
          courseId: item.courseId, requirementType: item.requirementType, termSequence: item.termSequence
        })),
        ...(curriculumEditing ? { expectedUpdatedAt: curriculumEditing.updatedAt } : {})
      };
      const path = "/academic/programs/" + encodeURIComponent(selectedProgram._id) + "/curricula" +
        (curriculumEditing ? "/" + encodeURIComponent(curriculumEditing._id) : "");
      const result: unknown = await request<unknown>(path, {
        method: curriculumEditing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      if (!isAcademicCurriculum(result, selectedProgram._id)) throw new Error("INVALID_RESPONSE");
      closeCurriculumForm();
      await loadCurricula(selectedProgram._id);
      setMessage(curriculumEditing ? "Draft curriculum version updated." : "Draft curriculum version created.");
    } catch (error) {
      setMessage(error instanceof Error && error.message === "AUTH"
        ? "Your academic.curriculum.create/update permission is missing."
        : "The curriculum was not saved. Verify active courses, the published calendar term and the latest draft version.");
    } finally {
      setSaving(false);
    }
  }

  async function publishCurriculum(curriculum: AcademicCurriculum) {
    if (!window.confirm("Publish curriculum version " + curriculum.version + "? Published versions are immutable; retire the current version before publishing a replacement.")) return;
    setSaving(true);
    setMessage("");
    try {
      const result: unknown = await request<unknown>(
        "/academic/programs/" + encodeURIComponent(curriculum.programId) + "/curricula/" + encodeURIComponent(curriculum._id) + "/publish",
        { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ expectedUpdatedAt: curriculum.updatedAt }) }
      );
      if (!isAcademicCurriculum(result, curriculum.programId) || result.status !== "published") throw new Error("INVALID_RESPONSE");
      await loadCurricula(curriculum.programId);
      setMessage("Curriculum version published and locked.");
    } catch (error) {
      setMessage(error instanceof Error && error.message === "AUTH"
        ? "Your academic.curriculum.publish permission is missing."
        : "The curriculum was not published. Retire the current published version and verify all referenced courses and the effective term.");
    } finally {
      setSaving(false);
    }
  }

  async function submitLifecycleAction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const action = curriculumAction;
    if (!action) return;
    if (action.kind === "archive" && action.reason.trim().length < 5) return;
    setSaving(true);
    setMessage("");
    try {
      if (action.kind === "archive") {
        const result: unknown = await request<unknown>("/academic/programs/" + encodeURIComponent(action.program._id) + "/archive", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ expectedUpdatedAt: action.program.updatedAt, reason: actionReason.trim() })
        });
        if (!isAcademicProgram(result) || result.status !== "archived") throw new Error("INVALID_RESPONSE");
        await load();
        setMessage("Academic program archived. Its curriculum history remains available.");
      } else {
        const result: unknown = await request<unknown>(
          "/academic/programs/" + encodeURIComponent(action.curriculum.programId) + "/curricula/" + encodeURIComponent(action.curriculum._id) + "/retire",
          { method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ expectedUpdatedAt: action.curriculum.updatedAt, reason: actionReason.trim() }) }
        );
        if (!isAcademicCurriculum(result, action.curriculum.programId) || result.status !== "retired") throw new Error("INVALID_RESPONSE");
        await loadCurricula(action.curriculum.programId);
        setMessage("Published curriculum version retired with its reasoned audit decision.");
      }
      setCurriculumAction(null);
      setActionReason("");
    } catch (error) {
      setMessage(error instanceof Error && error.message === "AUTH"
        ? "Your program archive or curriculum retirement permission is missing."
        : "The lifecycle decision was not applied. Reload the latest state and verify that dependent curriculum versions permit this transition.");
    } finally {
      setSaving(false);
    }
  }

  const departmentById = useMemo(() => new Map(organizations.map(org => [org._id, org])), [organizations]);
  const courseById = useMemo(() => new Map(courses.map(course => [course._id, course])), [courses]);
  const requirementCredits = requirements.reduce((sum, item) => sum + (courseById.get(item.courseId)?.credits ?? 0), 0);

  return <main className="domain-workspace">
    <div className="domain-workspace-heading"><div><p className="eyebrow">ACADEMIC STRUCTURE · PROGRAMMES & CURRICULA</p><h2>Program & curriculum management</h2><p>Govern academic programmes, versioned course requirements and effective academic terms. Published curriculum versions are immutable.</p></div><div className="row-actions"><button type="button" className="btn secondary" onClick={() => void load()} disabled={state === "loading" || saving}>Refresh</button><button type="button" className="btn primary" onClick={() => {setProgramEditing(null);setProgramDraft(emptyProgram);setProgramFormOpen(true);}} disabled={state !== "ready" || saving}>＋ New program</button></div></div>
    {message && <div className="alert" role="status">{message}</div>}
    {state === "loading" ? <div className="loading" role="status">Loading academic programmes, courses, calendars and departments…</div>
      : state === "unauthorized" ? <div className="empty"><h3>Program access denied</h3><p>Your session or academic programme permissions do not allow this workspace to load.</p></div>
      : state === "unavailable" ? <div className="empty"><h3>Academic reference data unavailable</h3><p>{message || "The workspace failed closed because an academic registry could not be verified."}</p><button type="button" className="btn secondary" onClick={() => void load()}>Retry</button></div>
      : <div className="domain-columns">
        <section className="panel">
          <div className="panel-head"><div><h3>Academic programmes</h3><p>{programs.length} programme record(s) · tenant scoped</p></div><input aria-label="Search programmes" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search code or name"/></div>
          {programFormOpen && <form className="form-panel" onSubmit={saveProgram}>
            <div className="panel-head"><div><h4>{programEditing ? "Edit draft program" : "Create academic program"}</h4><p>Only draft programmes can be changed.</p></div><button type="button" className="close" onClick={resetProgramForm} disabled={saving}>×</button></div>
            <div className="form-grid">
              <label>Program code<input required minLength={2} maxLength={64} pattern="[A-Z0-9][A-Z0-9_-]{1,63}" value={programDraft.code} onChange={event => setProgramDraft(current => ({...current,code:event.target.value.toUpperCase()}))}/></label>
              <label>Program name<input required minLength={2} maxLength={160} value={programDraft.name} onChange={event => setProgramDraft(current => ({...current,name:event.target.value}))}/></label>
              <label>Academic department<select required value={programDraft.departmentId} onChange={event => setProgramDraft(current => ({...current,departmentId:event.target.value}))}><option value="">Select department</option>{departments.map(item=><option key={item._id} value={item._id}>{item.name} · {item.code}</option>)}</select></label>
              <label>Award level<select value={programDraft.awardLevel} onChange={event => setProgramDraft(current => ({...current,awardLevel:event.target.value}))}>{["certificate","diploma","associate","bachelor","master","doctorate","other"].map(value=><option key={value} value={value}>{value[0].toUpperCase()+value.slice(1)}</option>)}</select></label>
              <label>Duration (terms)<input type="number" required min={1} max={24} step={1} value={programDraft.durationTerms} onChange={event => setProgramDraft(current => ({...current,durationTerms:Number(event.target.value)}))}/></label>
            </div>
            {departments.length === 0 && <p className="form-hint">Create an active academic department in Academic Organizations before creating a programme.</p>}
            <div className="form-actions"><button type="button" className="btn secondary" onClick={resetProgramForm} disabled={saving}>Cancel</button><button type="submit" className="btn primary" disabled={saving || departments.length === 0}>{saving ? "Saving…" : programEditing ? "Save draft" : "Create draft"}</button></div>
          </form>}
          <div className="table-scroll"><table className="data-table"><thead><tr><th>Programme</th><th>Department</th><th>Status</th><th>Actions</th></tr></thead><tbody>
            {visiblePrograms.length === 0 ? <tr><td colSpan={4}>No academic programmes match this search.</td></tr> : visiblePrograms.map(program => <tr key={program._id} >
              <td><button type="button" className="text-button" onClick={() => setSelectedProgramId(program._id)}>{program.code} · {program.name}</button><small>{program.awardLevel} · {program.durationTerms} terms · v{program.version}</small></td>
              <td>{departmentById.get(program.departmentId)?.name ?? program.departmentId}</td>
              <td><span className={"pill " + (program.status === "active" ? "green" : program.status === "archived" ? "amber" : "neutral")}>{program.status.toUpperCase()}</span></td>
              <td><div className="row-actions">{program.status === "draft" && <><button type="button" className="text-button" onClick={() => beginProgramEdit(program)} disabled={saving}>Edit</button><button type="button" className="text-button" onClick={() => void activateProgram(program)} disabled={saving}>Activate</button></>}{program.status === "active" && <button type="button" className="text-button" onClick={() => beginArchiveProgram(program)} disabled={saving}>Archive</button>}</div></td>
            </tr>)}
          </tbody></table></div>
        </section>
        <section className="panel">
          <div className="panel-head"><div><h3>Curriculum versions</h3><p>{selectedProgram ? selectedProgram.code + " · " + selectedProgram.name : "Select an academic programme"}</p></div><button type="button" className="btn primary" onClick={() => beginCurriculumForm()} disabled={!selectedProgram || selectedProgram.status !== "active" || curriculaState === "loading" || saving}>＋ New draft version</button></div>
          {!selectedProgram ? <div className="empty"><h3>Select a programme</h3><p>Choose an academic programme to inspect its curriculum history.</p></div>
            : selectedProgram.status !== "active" ? <div className="empty"><h3>Programme not active</h3><p>Activate the programme before creating or publishing curriculum versions.</p></div>
            : curriculaState === "loading" ? <div className="loading" role="status">Loading curriculum versions…</div>
            : curriculaState === "unauthorized" || curriculaState === "unavailable" ? <div className="empty"><h3>Curriculum versions unavailable</h3><p>Verify academic.curriculum.read permission and the tenant curriculum service.</p><button type="button" className="btn secondary" onClick={() => void loadCurricula(selectedProgram._id)}>Retry</button></div>
            : <div className="table-scroll"><table className="data-table"><thead><tr><th>Version</th><th>Effective term</th><th>Requirements</th><th>Credits</th><th>Status</th><th>Actions</th></tr></thead><tbody>
              {curricula.length === 0 ? <tr><td colSpan={6}>No curriculum versions have been created.</td></tr> : curricula.map(curriculum => <tr key={curriculum._id}>
                <td>v{curriculum.version}<small>{curriculum.name}</small></td><td>{curriculum.effectiveTermId}</td><td>{curriculum.requirements.length}</td><td>{curriculum.totalCredits}</td>
                <td><span className={"pill " + (curriculum.status === "published" ? "green" : curriculum.status === "retired" ? "amber" : "neutral")}>{curriculum.status.toUpperCase()}</span></td>
                <td><div className="row-actions">{curriculum.status === "draft" && <><button type="button" className="text-button" onClick={() => beginCurriculumForm(curriculum)} disabled={saving}>Edit draft</button><button type="button" className="text-button" onClick={() => void publishCurriculum(curriculum)} disabled={saving}>Publish</button></>}{curriculum.status === "published" && <button type="button" className="text-button" onClick={() => {setCurriculumAction({kind:"retire",curriculum});setActionReason("");}} disabled={saving}>Retire</button>}</div></td>
              </tr>)}
            </tbody></table></div>}
          {curriculumFormOpen && selectedProgram && <form className="form-panel" onSubmit={saveCurriculum}>
            <div className="panel-head"><div><h4>{curriculumEditing ? "Edit draft curriculum v" + curriculumEditing.version : "Create draft curriculum v" + ((curricula[0]?.version ?? 0) + 1)}</h4><p>Course metadata and credits are snapshotted. A published version cannot be edited.</p></div><button type="button" className="close" onClick={closeCurriculumForm} disabled={saving}>×</button></div>
            <label>Curriculum name<input required minLength={2} maxLength={160} value={curriculumName} onChange={event => setCurriculumName(event.target.value)}/></label>
            <div className="form-grid"><label>Published academic calendar<select required value={curriculumCalendarId} onChange={event => {setCurriculumCalendarId(event.target.value);setCurriculumTermCode("");}}><option value="">Select published calendar</option>{activeCalendars.map(calendar=><option key={calendar._id} value={calendar._id}>{calendar.academicYearCode} · {calendar.name}</option>)}</select></label><label>Effective term<select required value={curriculumTermCode} onChange={event => setCurriculumTermCode(event.target.value)}><option value="">Select scheduled or active term</option>{availableTerms.map(term=><option key={term.code} value={term.code}>{term.code} · {term.name}</option>)}</select></label></div>
            <div className="terms-heading"><div><b>Course requirements</b><small>Required and elective courses are ordered by programme term sequence.</small></div><span className="form-hint">{requirements.length} course(s) · {requirementCredits} credits</span></div>
            <div className="form-grid"><label>Active course<select value={requirementCourseId} onChange={event => setRequirementCourseId(event.target.value)}><option value="">Select course</option>{activeCourses.filter(course => !requirements.some(item => item.courseId === course._id)).map(course=><option key={course._id} value={course._id}>{course.code} · {course.title} ({course.credits} credits)</option>)}</select></label><label>Requirement type<select value={requirementType} onChange={event => setRequirementType(event.target.value as "required"|"elective")}><option value="required">Required</option><option value="elective">Elective</option></select></label><label>Programme term sequence<input type="number" min={1} max={selectedProgram.durationTerms} step={1} value={requirementTerm} onChange={event => setRequirementTerm(Number(event.target.value))}/></label><div className="field-action"><button type="button" className="btn secondary" onClick={addRequirement} disabled={!requirementCourseId || requirements.length >= 100 || !Number.isInteger(requirementTerm) || requirementTerm < 1 || requirementTerm > selectedProgram.durationTerms}>＋ Add requirement</button></div></div>
            <div className="table-scroll"><table className="data-table"><thead><tr><th>Course</th><th>Type</th><th>Term</th><th>Credits</th><th></th></tr></thead><tbody>{requirements.map(item => {const course=courseById.get(item.courseId);return <tr key={item.courseId}><td>{course?.code ?? item.courseId} · {course?.title ?? "Course reference"}</td><td>{item.requirementType}</td><td>{item.termSequence}</td><td>{course?.credits ?? "—"}</td><td><button type="button" className="text-button" onClick={() => setRequirements(current => current.filter(value => value.courseId !== item.courseId))} disabled={saving}>Remove</button></td></tr>;})}{requirements.length === 0 && <tr><td colSpan={5}>Add at least one active course requirement.</td></tr>}</tbody></table></div>
            {activeCourses.length === 0 && <p className="form-hint">Activate courses in Courses & Offerings before adding curriculum requirements.</p>}
            {activeCalendars.length === 0 && <p className="form-hint">Publish an academic calendar before creating an effective curriculum version.</p>}
            <div className="form-actions"><button type="button" className="btn secondary" onClick={closeCurriculumForm} disabled={saving}>Cancel</button><button type="submit" className="btn primary" disabled={saving || !curriculumName.trim() || !curriculumCalendarId || !curriculumTermCode || requirements.length === 0}>{saving ? "Saving…" : curriculumEditing ? "Save draft version" : "Create draft version"}</button></div>
          </form>}
        </section>
      </div>}
    {curriculumAction && <form className="form-panel" onSubmit={submitLifecycleAction}>
      <div className="panel-head"><div><h3>{curriculumAction.kind === "archive" ? "Archive academic programme" : "Retire published curriculum"}</h3><p>{curriculumAction.kind === "archive" ? curriculumAction.program.name : curriculumAction.curriculum.name + " · v" + curriculumAction.curriculum.version}</p></div><button type="button" className="close" onClick={() => setCurriculumAction(null)} disabled={saving}>×</button></div>
      <label>{curriculumAction.kind === "archive" ? "Archive reason" : "Curriculum retirement reason"} (5–500 characters)<textarea required minLength={5} maxLength={500} rows={3} value={actionReason} onChange={event => setActionReason(event.target.value)}/></label>
      <div className="form-actions"><button type="button" className="btn secondary" onClick={() => setCurriculumAction(null)} disabled={saving}>Cancel</button><button type="submit" className="btn primary" disabled={saving || actionReason.trim().length < 5}>{saving ? "Saving…" : curriculumAction.kind === "archive" ? "Confirm archive" : "Confirm retirement"}</button></div>
    </form>}
    <div className="inline-note">This workspace does not simulate student admissions, enrollment eligibility, prerequisites, timetable allocation or degree audit. It only displays and changes records returned by the tenant-scoped academic APIs. Published curriculum versions retain immutable course/credit snapshots and a reasoned retirement history.</div>
  </main>;
}
