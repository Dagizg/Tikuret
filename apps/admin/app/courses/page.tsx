"use client";

import { Archive, ArchiveRestore, Eye, Pencil } from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { AdminApiError, adminApi } from "../../lib/api";
import { CmsDrawer } from "../components/cms-drawer";

type Translation = { locale: string; title: string; description?: string | null; objectives?: string[] };
type Lesson = { id: string; slug: string; order: number; status: string; translations: Translation[] };
type Module = { id: string; slug: string; order: number; status: string; translations: Translation[]; lessons: Lesson[] };
type Course = { id: string; slug: string; order: number; status: string; translations: Translation[]; modules: Module[] };
type Revision = { id: string; contentType: string; contentId: string; locale: string; version: number; status: string; payload: Record<string, unknown> };

export default function CoursesPage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [revisions, setRevisions] = useState<Revision[]>([]);
  const [courseDrawer, setCourseDrawer] = useState<{ course: Course; mode: "view" | "settings" | "status" } | null>(null);
  const [activeRevision, setActiveRevision] = useState<Revision | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [courseList, revisionList] = await Promise.all([
        adminApi<Course[]>("/api/v1/admin/courses"),
        adminApi<Revision[]>("/api/v1/admin/content/revisions"),
      ]);
      setCourses(courseList);
      setRevisions(revisionList);
    } catch (requestError) {
      setError(requestError instanceof AdminApiError ? requestError.message : "Could not load content.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const workflow = async (revision: Revision) => {
    const action = revision.status === "DRAFT" ? "submit-review"
      : revision.status === "IN_REVIEW" ? "approve"
        : revision.status === "APPROVED" ? "publish" : null;
    if (!action) return;
    setWorking(revision.id);
    setError(null);
    try {
      await adminApi(`/api/v1/admin/content/${revision.id}/${action}`, { method: "POST" });
      await load();
      setActiveRevision(null);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not update revision.");
    } finally {
      setWorking(null);
    }
  };

  const createModule = async (course: Course, form: { slug: string; title: string; description: string }) => {
    const created = await adminApi<{ id: string }>("/api/v1/admin/modules", {
      method: "POST",
      body: JSON.stringify({
        courseId: course.id,
        slug: form.slug,
        order: course.modules.length + 1,
        locale: "am",
        title: form.title,
        description: form.description,
        objectives: [],
      }),
    });
    await adminApi(`/api/v1/admin/modules/${created.id}`, {
      method: "PATCH",
      body: JSON.stringify({ locale: "am", title: form.title, description: form.description, objectives: [] }),
    });
    await load();
  };

  const createLesson = async (module: Module, form: { slug: string; title: string; content: string }) => {
    await adminApi("/api/v1/admin/lessons", {
      method: "POST",
      body: JSON.stringify({
        moduleId: module.id,
        slug: form.slug,
        order: module.lessons.length + 1,
        estimatedDuration: 7,
        locale: "am",
        title: form.title,
        introduction: null,
        contentBlocks: [{ type: "text", text: form.content }],
        keyTakeaway: null,
      }),
    });
    await load();
  };

  const createCourse = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setWorking("new-course");
    setError(null);
    try {
      await adminApi("/api/v1/admin/courses", {
        method: "POST",
        body: JSON.stringify({
          slug: String(form.get("slug")),
          locale: String(form.get("locale")),
          title: String(form.get("title")),
          description: String(form.get("description")),
        }),
      });
      formElement.reset();
      await load();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not create course.");
    } finally {
      setWorking(null);
    }
  };

  const saveCourseSettings = async (event: FormEvent<HTMLFormElement>, course: Course) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setWorking(course.id);
    setError(null);
    try {
      await adminApi(`/api/v1/admin/courses/${course.id}/settings`, {
        method: "PATCH",
        body: JSON.stringify({
          order: Number(form.get("order")),
        }),
      });
      await load();
      setCourseDrawer(null);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not update course.");
    } finally {
      setWorking(null);
    }
  };

  const updateCourseStatus = async (course: Course, status: "DRAFT" | "ARCHIVED") => {
    setWorking(course.id);
    setError(null);
    try {
      await adminApi(`/api/v1/admin/courses/${course.id}/settings`, {
        method: "PATCH",
        body: JSON.stringify({ order: course.order, status }),
      });
      await load();
      setCourseDrawer(null);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not update course status.");
    } finally {
      setWorking(null);
    }
  };

  return (
    <main className="page">
      <header className="heading">
        <div><p className="eyebrow">COURSES</p><h1>Course library</h1><p className="muted">Manage Amharic modules and lessons and review content revisions.</p></div>
        <button type="button" className="secondary" onClick={() => void load()}>Refresh</button>
      </header>
      {error && <p className="error" role="alert">{error}</p>}
      {loading && <p>Loading courses…</p>}
      <section className="queue">
        <div className="sectionHead"><div><p className="eyebrow">Course setup</p><h2>Create a course</h2></div></div>
        <form className="form" onSubmit={(event) => void createCourse(event)}>
          <input required name="slug" pattern="[a-z0-9-]+" placeholder="Course slug" aria-label="Course slug" />
          <select name="locale" aria-label="Initial language" defaultValue="am"><option value="am">Amharic</option><option value="en">English</option></select>
          <input required name="title" placeholder="Course title" aria-label="Course title" />
          <textarea required name="description" placeholder="Course description" aria-label="Course description" />
          <button type="submit" className="secondary" disabled={working !== null}>{working === "new-course" ? "Creating…" : "Create course draft"}</button>
        </form>
      </section>
      <section className="queue">
        <div className="sectionHead"><div><p className="eyebrow">CONTENT WORKFLOW</p><h2>Revision queue</h2></div><span>{revisions.length} revisions</span></div>
        {revisions.length === 0 && !loading && <p className="muted">There are no revisions. New module and lesson drafts appear here.</p>}
        {revisions.map((revision) => {
          const action = revision.status === "DRAFT" ? "Submit for review"
            : revision.status === "IN_REVIEW" ? "Approve"
              : revision.status === "APPROVED" ? "Publish" : null;
          const title = typeof revision.payload.title === "string" ? revision.payload.title : revision.contentId;
          return (
            <div className="revision" key={revision.id}>
              <div><strong>{title}</strong><small>{revision.contentType} · {revision.locale} · v{revision.version}</small></div>
              <span className={`status ${revision.status.toLowerCase()}`}>{revision.status.replace("_", " ")}</span>
              {action && <button type="button" className="secondary" disabled={working === revision.id} onClick={() => setActiveRevision(revision)}>{action}</button>}
            </div>
          );
        })}
      </section>
      {courses.map((course) => {
        const courseTitle = course.translations.find((item) => item.locale === "am")?.title ?? course.slug;
        return (
          <section className="course" key={course.id}>
            <div className="sectionHead">
              <div><p className="eyebrow">{course.slug} · {course.status.toLowerCase()}</p><h2>{courseTitle}</h2></div>
              <div className="cmsRowActions">
                <span>{course.modules.length} modules</span>
                <button type="button" className="cmsIconButton" title="View course" aria-label={`View ${courseTitle}`} onClick={() => setCourseDrawer({ course, mode: "view" })}><Eye size={17} aria-hidden="true" /></button>
                <button type="button" className="cmsIconButton" title="Edit course settings" aria-label={`Edit ${courseTitle} settings`} onClick={() => setCourseDrawer({ course, mode: "settings" })}><Pencil size={16} aria-hidden="true" /></button>
                <button type="button" className="cmsIconButton" title={course.status === "ARCHIVED" ? "Restore course" : "Archive course"} aria-label={`${course.status === "ARCHIVED" ? "Restore" : "Archive"} ${courseTitle}`} onClick={() => setCourseDrawer({ course, mode: "status" })}>{course.status === "ARCHIVED" ? <ArchiveRestore size={16} aria-hidden="true" /> : <Archive size={16} aria-hidden="true" />}</button>
              </div>
            </div>
            {course.modules.map((module) => {
              const moduleTitle = module.translations.find((item) => item.locale === "am")?.title ?? module.slug;
              return (
                <article className="module" key={module.id}>
                  <div className="sectionHead">
                    <div><p className="eyebrow">MODULE {module.order} · {module.status.toLowerCase()}</p><h3>{moduleTitle}</h3></div>
                    <span>{module.lessons.length} lessons</span>
                  </div>
                  <ol className="lessons">
                    {module.lessons.map((lesson) => (
                      <li key={lesson.id}>
                        <span>{lesson.order}. {lesson.translations.find((item) => item.locale === "am")?.title ?? lesson.slug}</span>
                        <span className="status">{lesson.status.toLowerCase()}</span>
                      </li>
                    ))}
                  </ol>
                  <LessonForm disabled={working === module.id} onSubmit={async (form) => {
                    setWorking(module.id);
                    setError(null);
                    try { await createLesson(module, form); }
                    catch (requestError) { setError(requestError instanceof Error ? requestError.message : "Could not create lesson."); }
                    finally { setWorking(null); }
                  }} />
                </article>
              );
            })}
            <ModuleForm onSubmit={async (form) => {
              setWorking(course.id);
              setError(null);
              try { await createModule(course, form); }
              catch (requestError) { setError(requestError instanceof Error ? requestError.message : "Could not create module."); }
              finally { setWorking(null); }
            }} disabled={working === course.id} />
          </section>
        );
      })}
      {courseDrawer && (
        <CmsDrawer
          eyebrow={courseDrawer.mode === "view" ? "Course details" : courseDrawer.mode === "settings" ? "Course settings" : "Course status"}
          title={courseDrawer.course.translations.find((item) => item.locale === "am")?.title ?? courseDrawer.course.slug}
          onClose={() => setCourseDrawer(null)}
        >
          {courseDrawer.mode === "view" && (
            <section className="cmsDrawerSection">
              <div className="cmsDrawerMeta">
                <div><span>Status</span><strong>{courseDrawer.course.status}</strong></div>
                <div><span>Order</span><strong>{courseDrawer.course.order}</strong></div>
                <div><span>Modules</span><strong>{courseDrawer.course.modules.length}</strong></div>
              </div>
              {courseDrawer.course.translations.map((translation) => (
                <div className="cmsDrawerSection" key={translation.locale}>
                  <h3>{translation.title} · {translation.locale.toUpperCase()}</h3>
                  {translation.description && <p className="cmsDrawerText">{translation.description}</p>}
                </div>
              ))}
            </section>
          )}
          {courseDrawer.mode === "settings" && (
            <form className="form" onSubmit={(event) => void saveCourseSettings(event, courseDrawer.course)}>
              <label className="cmsField full">Order<input aria-label="Course order" type="number" min="0" max="10000" name="order" defaultValue={courseDrawer.course.order} /></label>
              <button type="submit" className="secondary" disabled={working !== null}>{working === courseDrawer.course.id ? "Saving…" : "Save order"}</button>
            </form>
          )}
          {courseDrawer.mode === "status" && (
            <section className="cmsDrawerSection">
              <p className="cmsDrawerText">{courseDrawer.course.status === "ARCHIVED" ? "Restore this course as a draft?" : "Archive this course?"}</p>
              <div className="cmsActions" style={{ marginTop: 16 }}>
                <button className="cmsSecondary" type="button" onClick={() => setCourseDrawer(null)}>Cancel</button>
                <button className="cmsPrimary" type="button" disabled={working === courseDrawer.course.id} onClick={() => void updateCourseStatus(courseDrawer.course, courseDrawer.course.status === "ARCHIVED" ? "DRAFT" : "ARCHIVED")}>{working === courseDrawer.course.id ? "Saving…" : courseDrawer.course.status === "ARCHIVED" ? "Restore as draft" : "Archive course"}</button>
              </div>
            </section>
          )}
        </CmsDrawer>
      )}
      {activeRevision && (
        <CmsDrawer
          eyebrow={`${activeRevision.contentType} · ${activeRevision.locale.toUpperCase()} · v${activeRevision.version}`}
          title={typeof activeRevision.payload.title === "string" ? activeRevision.payload.title : "Revision details"}
          onClose={() => setActiveRevision(null)}
        >
          <section className="cmsDrawerSection">
            <div className="cmsDrawerMeta">
              <div><span>Status</span><strong>{activeRevision.status.replace("_", " ")}</strong></div>
              <div><span>Revision ID</span><strong>{activeRevision.id}</strong></div>
            </div>
            <pre className="cmsDrawerPayload">{JSON.stringify(activeRevision.payload, null, 2)}</pre>
            <div className="cmsActions" style={{ marginTop: 16 }}>
              <button className="cmsPrimary" disabled={working === activeRevision.id} onClick={() => void workflow(activeRevision)}>{working === activeRevision.id ? "Saving…" : activeRevision.status === "DRAFT" ? "Submit for review" : activeRevision.status === "IN_REVIEW" ? "Approve" : "Publish"}</button>
            </div>
          </section>
        </CmsDrawer>
      )}
      <style>{`
        .page{width:100%;max-width:none;margin:0;padding:32px 28px 64px}.heading,.sectionHead{display:flex;align-items:center;justify-content:space-between;gap:14px}.heading h1,.sectionHead h2,.sectionHead h3{margin:0}.eyebrow{color:#9d4638;font-size:12px;font-weight:800;margin:0 0 6px}.muted{color:#777}.queue,.course{background:#fff;border:1px solid #e8e4d8;border-radius:18px;padding:20px;margin-top:22px}.queue .sectionHead,.course>.sectionHead{margin-bottom:14px}.revision{display:flex;align-items:center;gap:12px;padding:12px 0;border-top:1px solid #eee}.revision>div{display:grid;gap:4px;flex:1;min-width:0}.revision small{color:#777}.status{border-radius:100px;background:#eee;padding:5px 9px;font-size:12px;text-transform:capitalize;white-space:nowrap}.status.in_review{background:#fff1d3}.status.approved{background:#e5f1e9}.status.published{background:#dcece4}.secondary{border:1px solid #173d32;background:white;color:#173d32;border-radius:10px;padding:9px 12px;font-weight:700;cursor:pointer}.secondary:disabled{opacity:.5}.module{background:#f8f7f2;border:1px solid #ebe8de;border-radius:14px;padding:16px;margin-top:12px}.module h3{font-size:17px}.lessons{padding-left:22px}.lessons li{padding:7px 0;color:#333}.lessons li span:last-child{float:right;color:#777}.form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;padding-top:12px}.form input,.form textarea{width:100%;border:1px solid #dedccf;border-radius:9px;padding:10px}.form textarea{grid-column:span 2;min-height:80px;resize:vertical}.form button{justify-self:start}.error{background:#fde9e5;color:#8f3024;padding:12px;border-radius:12px}
        @media(max-width:650px){.page{padding:22px 14px}.revision{flex-wrap:wrap}.form{grid-template-columns:1fr}.form textarea{grid-column:auto}.heading{align-items:flex-start}}
      `}</style>
    </main>
  );
}

function ModuleForm({ disabled, onSubmit }: { disabled: boolean; onSubmit: (data: { slug: string; title: string; description: string }) => Promise<void> }) {
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    await onSubmit({ slug: String(form.get("slug")), title: String(form.get("title")), description: String(form.get("description")) });
    formElement.reset();
  };
  return <form className="form" onSubmit={(event) => void submit(event)}>
    <input required name="slug" pattern="[a-z0-9-]+" placeholder="Module slug (e.g. module-9)" aria-label="Module slug" />
    <input required name="title" placeholder="Amharic module title" aria-label="Module title" />
    <textarea name="description" placeholder="Module description" aria-label="Module description" />
    <button className="secondary" disabled={disabled}>Add module draft</button>
  </form>;
}

function LessonForm({ disabled, onSubmit }: { disabled: boolean; onSubmit: (data: { slug: string; title: string; content: string }) => Promise<void> }) {
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    await onSubmit({ slug: String(form.get("slug")), title: String(form.get("title")), content: String(form.get("content")) });
    formElement.reset();
  };
  return <form className="form" onSubmit={(event) => void submit(event)}>
    <input required name="slug" pattern="[a-z0-9-]+" placeholder="Lesson slug" aria-label="Lesson slug" />
    <input required name="title" placeholder="Amharic lesson title" aria-label="Lesson title" />
    <textarea required name="content" placeholder="Lesson body (plain text)" aria-label="Lesson body" />
    <button className="secondary" disabled={disabled}>Add lesson draft</button>
  </form>;
}
