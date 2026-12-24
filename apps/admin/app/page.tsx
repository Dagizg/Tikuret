"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AdminApiError, adminApi } from "../lib/api";
import { PaginationControls, usePagination } from "./components/cms-pagination";

type Dashboard = { courses: number; modules: number; lessons: number; drafts: number; pendingReview: number; publishedRevisions: number };
type Course = { id: string; slug: string; status: string; translations: Array<{ locale: string; title: string }> };
type Revision = { id: string; contentType: string; contentId: string; locale: string; version: number; status: string };

export default function DashboardPage() {
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [revisions, setRevisions] = useState<Revision[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const coursesPagination = usePagination(courses);
  const revisionsPagination = usePagination(revisions);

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
                {courses.length ? coursesPagination.items.map((course) => (
                  <Link key={course.id} className="courseRow" href="/courses">
                    <span><strong>{course.translations.find((item) => item.locale === "am")?.title ?? course.slug}</strong><small>{course.slug} · {course.status.toLowerCase()}</small></span><span>›</span>
                  </Link>
                )) : <p className="muted">No courses returned by the API.</p>}
                <PaginationControls pagination={coursesPagination} />
              </div>
              <div className="panel">
                <div className="panelHead"><div><p className="eyebrow">Workflow</p><h2>Needs attention</h2></div></div>
                {revisions.length ? revisionsPagination.items.map((revision) => (
                  <div key={revision.id} className="revisionRow"><strong>{revision.contentType} · {revision.locale}</strong><span>v{revision.version} · {revision.status.replace("_", " ")}</span></div>
                )) : <p className="muted">No revisions are waiting for review or publication.</p>}
                <PaginationControls pagination={revisionsPagination} />
              </div>
            </div>
          </>
        )}
      </section>
      <style>{`
        .shell{min-height:calc(100vh - 64px);width:100%;max-width:none;margin:0}.content{padding:32px 28px 64px}.topbar,.panelHead{display:flex;align-items:center;justify-content:space-between;gap:16px}.eyebrow{margin:0 0 6px;color:#287bba;font-size:12px;font-weight:700;text-transform:uppercase}.topbar h1,.panel h2{margin:0}.primary{border:0;border-radius:12px;background:#004250;color:white;padding:12px 16px;font-weight:700;text-decoration:none}.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin:28px 0}.stats article{background:white;border:1px solid #d9d9e2;border-radius:16px;padding:20px;display:grid;gap:8px}.stats strong{font-size:28px}.stats small,.muted{color:#777}.columns{display:grid;grid-template-columns:1.2fr 1fr;gap:16px}.panel{background:white;border:1px solid #d9d9e2;border-radius:16px;padding:20px}.panelHead{margin-bottom:14px}.panelHead a{color:#004250}.courseRow,.revisionRow{display:flex;justify-content:space-between;align-items:center;padding:13px 0;border-top:1px solid #eee;text-decoration:none;color:#252525;gap:10px}.courseRow span:first-child{display:grid;gap:5px}.courseRow small,.revisionRow span{color:#777}.error{background:#fde9e5;color:#8f3024;padding:12px;border-radius:12px;margin:18px 0;display:flex;justify-content:space-between}.error button{border:0;background:transparent;text-decoration:underline;color:inherit;cursor:pointer}
        @media(max-width:900px){.content{padding:20px}.stats{grid-template-columns:repeat(2,1fr)}.columns{grid-template-columns:1fr}}
      `}</style>
    </main>
  );
}
