"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { BarChart3, BookOpen, LayoutDashboard, Settings, Users } from "lucide-react";
import { AdminApiError, adminApi } from "../lib/api";

type Dashboard = { courses: number; modules: number; lessons: number; drafts: number; pendingReview: number; publishedRevisions: number };
type Course = { id: string; slug: string; status: string; translations: Array<{ locale: string; title: string }> };
type Revision = { id: string; contentType: string; contentId: string; locale: string; version: number; status: string };

const nav = [
  { label: "Dashboard", href: "/", icon: LayoutDashboard },
  { label: "Courses", href: "/courses", icon: BookOpen },
  { label: "Users", href: "/users", icon: Users },
  { label: "Analytics", href: "/analytics", icon: BarChart3 },
  { label: "Settings", href: "/settings", icon: Settings },
];

export default function DashboardPage() {
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [revisions, setRevisions] = useState<Revision[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [stats, allCourses, reviewQueue] = await Promise.all([
        adminApi<Dashboard>("/api/v1/admin/dashboard"),
        adminApi<Course[]>("/api/v1/admin/courses"),
        adminApi<Revision[]>("/api/v1/admin/content/revisions"),
      ]);
      setDashboard(stats);
      setCourses(allCourses);
      setRevisions(reviewQueue.filter((revision) => revision.status === "IN_REVIEW" || revision.status === "APPROVED"));
    } catch (requestError) {
      setError(requestError instanceof AdminApiError ? requestError.message : "Could not load CMS data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  return (
    <main className="shell">
      <aside className="sidebar">
        <div className="brand"><img src="/tikuret-logo.svg" alt="Tikuret" className="brandLogo" /><strong>Tikuret CMS</strong></div>
        <nav aria-label="CMS navigation">
          {nav.map(({ label, href, icon: Icon }) => (
            <Link key={label} href={href} className={label === "Dashboard" ? "navItem active" : "navItem"}>
              <Icon size={18} /> {label}
            </Link>
          ))}
        </nav>
      </aside>
      <section className="content">
        <header className="topbar">
          <div><p className="eyebrow">Tikuret CMS</p><h1>Content dashboard</h1></div>
          <Link className="primary" href="/courses">Manage courses</Link>
        </header>
        {error && <div className="error" role="alert">{error}<button onClick={() => void load()}>Try again</button></div>}
        {loading && <p>Loading live API data…</p>}
        {dashboard && (
          <>
            <div className="stats">
              {[
                ["Courses", dashboard.courses],
                ["Modules", dashboard.modules],
                ["Lessons", dashboard.lessons],
                ["Draft revisions", dashboard.drafts],
                ["Pending review", dashboard.pendingReview],
                ["Published revisions", dashboard.publishedRevisions],
              ].map(([label, count]) => <article key={String(label)}><span>{label}</span><strong>{count}</strong><small>Live API data</small></article>)}
            </div>
            <div className="columns">
              <div className="panel">
                <div className="panelHead"><div><p className="eyebrow">Library</p><h2>Courses</h2></div><Link href="/courses">View all</Link></div>
                {courses.length ? courses.map((course) => (
                  <Link key={course.id} className="courseRow" href="/courses">
                    <span><strong>{course.translations.find((item) => item.locale === "am")?.title ?? course.slug}</strong><small>{course.slug} · {course.status.toLowerCase()}</small></span><span>›</span>
                  </Link>
                )) : <p className="muted">No courses returned by the API.</p>}
              </div>
              <div className="panel">
                <div className="panelHead"><div><p className="eyebrow">Workflow</p><h2>Needs attention</h2></div></div>
                {revisions.length ? revisions.map((revision) => (
                  <div key={revision.id} className="revisionRow"><strong>{revision.contentType} · {revision.locale}</strong><span>v{revision.version} · {revision.status.replace("_", " ")}</span></div>
                )) : <p className="muted">No revisions are waiting for review or publication.</p>}
              </div>
            </div>
          </>
        )}
      </section>
      <style>{`
        .shell{min-height:calc(100vh - 64px);display:grid;grid-template-columns:220px 1fr}.sidebar{background:#173d32;color:white;padding:24px 16px}.brand{display:flex;align-items:center;gap:10px;margin-bottom:32px}.brandLogo{width:52px;height:52px;border-radius:12px;background:white;object-fit:contain}.brand strong{font-size:14px}.sidebar nav{display:grid;gap:8px}.navItem{display:flex;align-items:center;gap:10px;color:#dfe9e4;text-decoration:none;padding:12px;border-radius:12px}.navItem.active,.navItem:hover{background:#ffffff12;color:white}.content{padding:32px 40px}.topbar,.panelHead{display:flex;align-items:center;justify-content:space-between;gap:16px}.eyebrow{margin:0 0 6px;color:#9d4638;font-size:12px;font-weight:700;text-transform:uppercase}.topbar h1,.panel h2{margin:0}.primary{border:0;border-radius:12px;background:#173d32;color:white;padding:12px 16px;font-weight:700;text-decoration:none}.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin:28px 0}.stats article{background:white;border:1px solid #e8e4d8;border-radius:16px;padding:20px;display:grid;gap:8px}.stats strong{font-size:28px}.stats small,.muted{color:#777}.columns{display:grid;grid-template-columns:1.2fr 1fr;gap:16px}.panel{background:white;border:1px solid #e8e4d8;border-radius:16px;padding:20px}.panelHead{margin-bottom:14px}.panelHead a{color:#173d32}.courseRow,.revisionRow{display:flex;justify-content:space-between;align-items:center;padding:13px 0;border-top:1px solid #eee;text-decoration:none;color:#252525;gap:10px}.courseRow span:first-child{display:grid;gap:5px}.courseRow small,.revisionRow span{color:#777}.error{background:#fde9e5;color:#8f3024;padding:12px;border-radius:12px;margin:18px 0;display:flex;justify-content:space-between}.error button{border:0;background:transparent;text-decoration:underline;color:inherit;cursor:pointer}
        @media(max-width:900px){.shell{grid-template-columns:1fr}.sidebar{display:none}.content{padding:20px}.stats{grid-template-columns:repeat(2,1fr)}.columns{grid-template-columns:1fr}}
      `}</style>
    </main>
  );
}
