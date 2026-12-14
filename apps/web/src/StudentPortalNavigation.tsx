type StudentDestination = { view: string; label: string; detail: string; readiness: "partial" | "planned" };

const STUDENT_DESTINATIONS: readonly StudentDestination[] = [
  { view: "learning", label: "My learning", detail: "Enrolled learning spaces, assignment submissions and instructor feedback.", readiness: "partial" },
  { view: "assessment", label: "Assessments & grades", detail: "Gradebook-backed assessment records; broader assessment and moderation workflows remain in progress.", readiness: "partial" },
  { view: "records", label: "Academic records", detail: "Released results are available in this workspace; transcripts and progression services are pending.", readiness: "partial" },
  { view: "timetableAttendance", label: "Timetable & attendance", detail: "Class schedules, attendance records and correction requests.", readiness: "planned" },
  { view: "finance", label: "Student finance", detail: "Fees, invoices, receipts, scholarships and payment history.", readiness: "planned" },
  { view: "library", label: "Library services", detail: "Catalogue search, loans, renewals, reservations and digital resources.", readiness: "planned" },
  { view: "communications", label: "Notices & messages", detail: "Institution announcements, direct messages and notification preferences.", readiness: "planned" },
  { view: "studentServices", label: "Student support", detail: "Service requests, support cases and referrals.", readiness: "planned" }
];

export default function StudentPortalNavigation({ onNavigate }: { onNavigate: (view: string) => void }) {
  return (
    <section className="workspace-shortcut-section" aria-label="Student workspace destinations">
      <div className="panel-head">
        <div>
          <h2>Student services</h2>
          <p>Open the academic and campus services available from your student workspace.</p>
        </div>
      </div>
      <div className="workspace-shortcut-grid">
        {STUDENT_DESTINATIONS.map(destination => (
          <button type="button" className="workspace-shortcut" key={destination.view} onClick={() => onNavigate(destination.view)}>
            <span>{destination.label}</span>
            <small>{destination.detail}</small>
            <b>{destination.readiness === "partial" ? "Partially connected" : "Coming as services are integrated"}</b>
          </button>
        ))}
      </div>
      <p className="inline-note">Readiness labels are explicit: destinations marked planned open their scoped workspace but do not imply that a backend workflow is available. No sample student, financial or library data is fabricated.</p>
    </section>
  );
}
