import { useState } from "react";

const tabs = ["Overview", "Learning", "Academic", "Administration"] as const;
type Tab = (typeof tabs)[number];

const cards = [
  { title: "Academic operations", detail: "Academic structures, courses, enrolment and progression.", area: "ACADEMIC" },
  { title: "Learning experience", detail: "Learning delivery, course spaces, activities and assessment.", area: "LEARNING" },
  { title: "People and records", detail: "Student records, staff profiles, grades and transcripts.", area: "RECORDS" },
  { title: "Institutional services", detail: "Finance, library resources and university communication.", area: "SERVICES" }
];

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>("Overview");
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <aside className="sidebar">
        <div className="brand"><span className="brand-mark">U</span><span>ULMS<small>UNIVERSITY PLATFORM</small></span></div>
        <div className="nav-label">WORKSPACE</div>
        <nav aria-label="Primary navigation">
          {tabs.map((tab) => (
            <button key={tab} className={activeTab === tab ? "nav-item active" : "nav-item"} onClick={() => setActiveTab(tab)}>
              <span className="nav-dot" />{tab}
            </button>
          ))}
        </nav>
        <div className="sidebar-foot"><span className="status-dot" />Platform foundation</div>
      </aside>
      <main className="main-area">
        <header className="topbar">
          <div><p className="eyebrow">UNIVERSITY WORKSPACE</p><h1>{activeTab}</h1></div>
          <div className="topbar-meta"><span className="environment">FOUNDATION PREVIEW</span><span className="avatar">U</span></div>
        </header>
        <section className="welcome">
          <div><p className="eyebrow light">ULMS PLATFORM</p><h2>One connected university ecosystem.</h2><p className="welcome-copy">A modular foundation for academic, learning and institutional operations.</p></div>
          <div className="welcome-orbit" aria-hidden="true"><div className="orbit-ring"><span>U</span></div></div>
        </section>
        <div className="section-heading"><div><p className="eyebrow">PLATFORM DOMAINS</p><h2>Workspace overview</h2></div><span className="muted-label">FOUNDATION · NOT PRODUCTION DATA</span></div>
        <section className="domain-grid" aria-label="Platform domains">
          {cards.map((card, index) => (
            <article className="domain-card" key={card.title}>
              <div className="card-top"><span className="card-index">0{index + 1}</span><span className="card-area">{card.area}</span></div>
              <h3>{card.title}</h3><p>{card.detail}</p><span className="card-link">Domain foundation <span aria-hidden="true">↗</span></span>
            </article>
          ))}
        </section>
        <section className="governance-grid">
          <article className="governance-card"><p className="eyebrow">PLATFORM CONTROL</p><h3>MAC</h3><p>Master Admin Console</p><span>Controls and configures the platform</span></article>
          <article className="governance-card"><p className="eyebrow">OPERATIONAL VISIBILITY</p><h3>MAD</h3><p>Master Admin Dashboard</p><span>Monitors platform state and service health</span></article>
        </section>
        <footer className="page-footer">ULMS · Approved modular interface direction <span>Early foundation preview · No live institutional data</span></footer>
      </main>
    </div>
  );
}
