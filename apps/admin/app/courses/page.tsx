"use client";

import { Archive, ArchiveRestore, Eye, Pencil, Plus } from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { AdminApiError, adminApi } from "../../lib/api";
import { CmsDrawer } from "../components/cms-drawer";
import { PaginationControls, usePagination } from "../components/cms-pagination";

type Translation = { locale: string; title: string; description?: string | null; objectives?: string[] };
type Lesson = { id: string; slug: string; order: number; status: string; translations: Translation[] };
type Module = { id: string; slug: string; order: number; status: string; translations: Translation[]; lessons: Lesson[] };
type Course = { id: string; slug: string; order: number; status: string; translations: Translation[]; modules: Module[] };
type Revision = { id: string; contentType: string; contentId: string; locale: string; version: number; status: string; payload: Record<string, unknown> };

function courseTranslation(course: Course, locale: string) {
  return course.translations.find((item) => item.locale === locale);
}

function courseTitle(course: Course) {
  return courseTranslation(course, "am")?.title ?? course.slug;
}

export default function CoursesPage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [revisions, setRevisions] = useState<Revision[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [moduleCreateCourseId, setModuleCreateCourseId] = useState<string | null>(null);
  const [lessonCreateModuleId, setLessonCreateModuleId] = useState<string | null>(null);
  const [courseDrawer, setCourseDrawer] = useState<{ course: Course; mode: "view" | "edit" | "status" } | null>(null);
  const [activeRevision, setActiveRevision] = useState<Revision | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState<string | null>(null);
  const revisionsPagination = usePagination(revisions);
  const coursesPagination = usePagination(courses);

  const openCourseDrawer = (course: Course, mode: "view" | "edit" | "status") => {
    setError(null);
    setNotice(null);
    setCourseDrawer({ course, mode });
  };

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
      setCreateOpen(false);
      setNotice("Course draft created.");
      await load();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not create course.");
    } finally {
      setWorking(null);
    }
  };

  const saveCourseTranslation = async (event: FormEvent<HTMLFormElement>, course: Course) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setWorking(course.id);
    setError(null);
    setNotice(null);
    try {
      await adminApi(`/api/v1/admin/courses/${course.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          locale: String(form.get("locale")),
          title: String(form.get("title")),
          description: String(form.get("description")),
        }),
      });
      await load();
      setNotice("Course translation saved as a draft revision. Review and publish it from Revision history.");
      setCourseDrawer(null);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not save the course translation.");
    } finally {
      setWorking(null);
    }
  };

  const saveCourseSettings = async (event: FormEvent<HTMLFormElement>, course: Course) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setWorking(course.id);
    setError(null);
    setNotice(null);
    try {
      await adminApi(`/api/v1/admin/courses/${course.id}/settings`, {
        method: "PATCH",
        body: JSON.stringify({
          order: Number(form.get("order")),
        }),
      });
      await load();
      setNotice("Course settings updated.");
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
    setNotice(null);
    try {
      await adminApi(`/api/v1/admin/courses/${course.id}/settings`, {
        method: "PATCH",
        body: JSON.stringify({ order: course.order, status }),
      });
      await load();
      setNotice(status === "ARCHIVED" ? "Course archived." : "Course restored as a draft.");
      setCourseDrawer(null);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not update course status.");
    } finally {
      setWorking(null);
    }
  };

  const moduleCreateCourse = moduleCreateCourseId
    ? courses.find((course) => course.id === moduleCreateCourseId) ?? null
    : null;
  const lessonCreateModule = (() => {
    if (!lessonCreateModuleId) return null;
    for (const course of courses) {
      const module = course.modules.find((item) => item.id === lessonCreateModuleId);
      if (module) return module;
    }
    return null;
  })();

  return (
    <main className="page">
      <header className="heading">
        <div><p className="eyebrow">COURSES</p><h1>Course library</h1><p className="muted">Manage Amharic modules and lessons and review content revisions.</p></div>
        <div className="cmsRowActions">
          <button type="button" className="secondary" onClick={() => void load()}>Refresh</button>
          <button
            type="button"
            className="cmsPrimary cmsHeaderAction"
            onClick={() => {
              setError(null);
              setNotice(null);
              setCreateOpen(true);
            }}
          >
            <Plus size={16} aria-hidden="true" />
            Create course
          </button>
        </div>
      </header>
      {error && <p className="error" role="alert">{error}</p>}
      {notice && <p className="notice" role="status">{notice}</p>}
      {loading && <p>Loading courses…</p>}
      <section className="queue">
        <div className="sectionHead"><div><p className="eyebrow">CONTENT WORKFLOW</p><h2>Revision queue</h2></div><span>{revisions.length} revisions</span></div>
        {revisions.length === 0 && !loading && <p className="muted">There are no revisions. New module and lesson drafts appear here.</p>}
        {revisionsPagination.items.map((revision) => {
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
        <PaginationControls pagination={revisionsPagination} />
      </section>
      {coursesPagination.items.map((course) => {
        const title = courseTitle(course);
        return (
          <section className="course" key={course.id}>
            <div className="sectionHead">
              <div><p className="eyebrow">{course.slug} · {course.status.toLowerCase()}</p><h2>{title}</h2></div>
              <div className="cmsRowActions">
                <span>{course.modules.length} modules</span>
                <button type="button" className="cmsSecondary cmsHeaderAction" onClick={() => { setError(null); setNotice(null); setModuleCreateCourseId(course.id); }}><Plus size={15} aria-hidden="true" />Add module</button>
                <button type="button" className="cmsIconButton" title="View course" aria-label={`View ${title}`} onClick={() => openCourseDrawer(course, "view")}><Eye size={17} aria-hidden="true" /></button>
                <button type="button" className="cmsIconButton" title="Edit course" aria-label={`Edit ${title}`} onClick={() => openCourseDrawer(course, "edit")}><Pencil size={16} aria-hidden="true" /></button>
                <button type="button" className="cmsIconButton" title={course.status === "ARCHIVED" ? "Restore course" : "Archive course"} aria-label={`${course.status === "ARCHIVED" ? "Restore" : "Archive"} ${title}`} onClick={() => openCourseDrawer(course, "status")}>{course.status === "ARCHIVED" ? <ArchiveRestore size={16} aria-hidden="true" /> : <Archive size={16} aria-hidden="true" />}</button>
              </div>
            </div>
            {course.modules.map((module) => {
              const moduleTitle = module.translations.find((item) => item.locale === "am")?.title ?? module.slug;
              return (
                <article className="module" key={module.id}>
                  <div className="sectionHead">
                    <div><p className="eyebrow">MODULE {module.order} · {module.status.toLowerCase()}</p><h3>{moduleTitle}</h3></div>
                    <div className="cmsRowActions">
                      <span>{module.lessons.length} lessons</span>
                      <button type="button" className="cmsSecondary cmsHeaderAction" onClick={() => { setError(null); setNotice(null); setLessonCreateModuleId(module.id); }}><Plus size={15} aria-hidden="true" />Add lesson</button>
                    </div>
                  </div>
                  <ol className="lessons">
                    {module.lessons.map((lesson) => (
                      <li key={lesson.id}>
                        <span>{lesson.order}. {lesson.translations.find((item) => item.locale === "am")?.title ?? lesson.slug}</span>
                        <span className="status">{lesson.status.toLowerCase()}</span>
                      </li>
                    ))}
                  </ol>
                </article>
              );
            })}
          </section>
        );
      })}
      <PaginationControls pagination={coursesPagination} />
      {moduleCreateCourse && (
        <CmsDrawer
          eyebrow="New module"
          title={`Add module to ${courseTitle(moduleCreateCourse)}`}
          onClose={() => setModuleCreateCourseId(null)}
        >
          {error && <p className="error" role="alert">{error}</p>}
          {notice && <p className="notice" role="status">{notice}</p>}
          <ModuleForm
            disabled={working === moduleCreateCourse.id}
            onCancel={() => setModuleCreateCourseId(null)}
            onSubmit={async (form) => {
              setWorking(moduleCreateCourse.id);
              setError(null);
              setNotice(null);
              try {
                await createModule(moduleCreateCourse, form);
                setModuleCreateCourseId(null);
                setNotice("Module draft created.");
              } catch (requestError) {
                setError(requestError instanceof Error ? requestError.message : "Could not create module.");
              } finally {
                setWorking(null);
              }
            }}
          />
        </CmsDrawer>
      )}
      {lessonCreateModule && (
        <CmsDrawer
          eyebrow="New lesson"
          title={`Add lesson to ${lessonCreateModule.translations.find((item) => item.locale === "am")?.title ?? lessonCreateModule.slug}`}
          onClose={() => setLessonCreateModuleId(null)}
        >
          {error && <p className="error" role="alert">{error}</p>}
          {notice && <p className="notice" role="status">{notice}</p>}
          <LessonForm
            disabled={working === lessonCreateModule.id}
            onCancel={() => setLessonCreateModuleId(null)}
            onSubmit={async (form) => {
              setWorking(lessonCreateModule.id);
              setError(null);
              setNotice(null);
              try {
                await createLesson(lessonCreateModule, form);
                setLessonCreateModuleId(null);
                setNotice("Lesson draft created.");
              } catch (requestError) {
                setError(requestError instanceof Error ? requestError.message : "Could not create lesson.");
              } finally {
                setWorking(null);
              }
            }}
          />
        </CmsDrawer>
      )}
      {createOpen && (
        <CmsDrawer
          eyebrow="New course"
          title="Create a course"
          onClose={() => setCreateOpen(false)}
        >
          {error && <p className="error" role="alert">{error}</p>}
          {notice && <p className="notice" role="status">{notice}</p>}
          <form className="cmsForm" onSubmit={(event) => void createCourse(event)}>
            <label className="cmsField">
              Course slug
              <input required name="slug" pattern="[a-z0-9-]+" placeholder="course-slug" />
            </label>
            <label className="cmsField">
              Initial language
              <select name="locale" defaultValue="am">
                <option value="am">Amharic</option>
                <option value="en">English</option>
              </select>
            </label>
            <label className="cmsField full">
              Title
              <input required name="title" maxLength={160} placeholder="Course title" />
            </label>
            <label className="cmsField full">
              Description
              <textarea required name="description" maxLength={3000} placeholder="Course description" />
            </label>
            <div className="cmsActions">
              <button
                type="button"
                className="cmsSecondary"
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </button>
              <button type="submit" className="cmsPrimary" disabled={working !== null}>
                {working === "new-course" ? "Creating…" : "Create course draft"}
              </button>
            </div>
          </form>
        </CmsDrawer>
      )}
      {courseDrawer && (() => {
        const drawerTranslation = courseTranslation(courseDrawer.course, "am");
        return (
        <CmsDrawer
          eyebrow={courseDrawer.mode === "view" ? "Course details" : courseDrawer.mode === "edit" ? "Edit course" : "Course status"}
          title={courseTitle(courseDrawer.course)}
          onClose={() => setCourseDrawer(null)}
        >
          {error && <p className="error" role="alert">{error}</p>}
          {notice && <p className="notice" role="status">{notice}</p>}
          {courseDrawer.mode === "view" && (
            <>
              <div className="cmsDrawerMeta">
                <div><span>Status</span><strong>{courseDrawer.course.status}</strong></div>
                <div><span>Order</span><strong>{courseDrawer.course.order}</strong></div>
                <div><span>Modules</span><strong>{courseDrawer.course.modules.length}</strong></div>
              </div>
              {courseDrawer.course.modules.length > 0 && (
                <section className="cmsDrawerSection">
                  <h3>Modules and lessons</h3>
                  <ol className="lessons">
                    {courseDrawer.course.modules.map((module) => (
                      <li key={module.id}>
                        <span>{module.order}. {module.translations.find((item) => item.locale === "am")?.title ?? module.slug} · {module.status.toLowerCase()}</span>
                        <small>{module.lessons.length} {module.lessons.length === 1 ? "lesson" : "lessons"}</small>
                      </li>
                    ))}
                  </ol>
                </section>
              )}
              {courseDrawer.course.translations.map((translation) => (
                <section className="cmsDrawerSection" key={translation.locale}>
                  <div className="cmsDrawerSectionHeader">
                    <h3>{translation.title}</h3>
                    <span className="cmsStatus">{translation.locale.toUpperCase()}</span>
                  </div>
                  {translation.description && <p className="cmsDrawerText">{translation.description}</p>}
                </section>
              ))}
            </>
          )}
          {courseDrawer.mode === "edit" && (
            <>
              <section className="cmsDrawerSection">
                <h3>Edit translation</h3>
                <form className="cmsForm" onSubmit={(event) => void saveCourseTranslation(event, courseDrawer.course)}>
                  <label className="cmsField full">Language
                    <select
                      name="locale"
                      defaultValue="am"
                      onChange={(event) => {
                        const translation = courseTranslation(courseDrawer.course, event.target.value);
                        const form = event.currentTarget.form;
                        const titleInput = form?.elements.namedItem("title");
                        const descriptionInput = form?.elements.namedItem("description");
                        if (titleInput instanceof HTMLInputElement) titleInput.value = translation?.title ?? "";
                        if (descriptionInput instanceof HTMLTextAreaElement) descriptionInput.value = translation?.description ?? "";
                      }}
                    >
                      <option value="am">Amharic</option>
                      <option value="en">English</option>
                    </select>
                  </label>
                  <label className="cmsField full">Title<input name="title" required maxLength={160} defaultValue={drawerTranslation?.title ?? ""} /></label>
                  <label className="cmsField full">Description<textarea name="description" required maxLength={3000} defaultValue={drawerTranslation?.description ?? ""} /></label>
                  <div className="cmsActions">
                    <button className="cmsPrimary" disabled={working === courseDrawer.course.id}>{working === courseDrawer.course.id ? "Saving…" : "Save revision"}</button>
                  </div>
                </form>
              </section>
              <section className="cmsDrawerSection">
                <h3>Settings</h3>
                <form className="cmsForm" onSubmit={(event) => void saveCourseSettings(event, courseDrawer.course)}>
                  <label className="cmsField full">Order<input aria-label="Course order" type="number" min="0" max="10000" name="order" defaultValue={courseDrawer.course.order} /></label>
                  <div className="cmsActions">
                    <button type="submit" className="cmsPrimary" disabled={working === courseDrawer.course.id}>{working === courseDrawer.course.id ? "Saving…" : "Save settings"}</button>
                  </div>
                </form>
              </section>
            </>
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
        );
      })()}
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
        .page{width:100%;max-width:none;margin:0;padding:32px 28px 64px}.heading,.sectionHead{display:flex;align-items:center;justify-content:space-between;gap:14px}.heading h1,.sectionHead h2,.sectionHead h3{margin:0}.eyebrow{color:#287bba;font-size:12px;font-weight:800;margin:0 0 6px}.muted{color:#777}.queue,.course{background:#fff;border:1px solid #d9d9e2;border-radius:18px;padding:20px;margin-top:22px}.queue .sectionHead,.course>.sectionHead{margin-bottom:14px}.revision{display:flex;align-items:center;gap:12px;padding:12px 0;border-top:1px solid #eee}.revision>div{display:grid;gap:4px;flex:1;min-width:0}.revision small{color:#777}.status{border-radius:100px;background:#eee;padding:5px 9px;font-size:12px;text-transform:capitalize;white-space:nowrap}.status.in_review{background:#fff1d3}.status.approved{background:#d9f1f0}.status.published{background:#e4f0fa}.secondary{border:1px solid #004250;background:white;color:#004250;border-radius:10px;padding:9px 12px;font-weight:700;cursor:pointer}.secondary:disabled{opacity:.5}.module{background:#f8f7f2;border:1px solid #ebe8de;border-radius:14px;padding:16px;margin-top:12px}.module h3{font-size:17px}.lessons{padding-left:22px}.lessons li{padding:7px 0;color:#333}.lessons li span:last-child{float:right;color:#777}.form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;padding-top:12px}.form input,.form textarea{width:100%;border:1px solid #dedccf;border-radius:9px;padding:10px}.form textarea{grid-column:span 2;min-height:80px;resize:vertical}.form button{justify-self:start}.error{background:#fde9e5;color:#8f3024;padding:12px;border-radius:12px}.notice{background:#e7f2ea;color:#24563f;padding:12px;border-radius:12px}
        @media(max-width:650px){.page{padding:22px 14px}.revision{flex-wrap:wrap}.form{grid-template-columns:1fr}.form textarea{grid-column:auto}.heading{align-items:flex-start}}
      `}</style>
    </main>
  );
}

function ModuleForm({ disabled, onSubmit, onCancel }: { disabled: boolean; onCancel: () => void; onSubmit: (data: { slug: string; title: string; description: string }) => Promise<void> }) {
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    await onSubmit({ slug: String(form.get("slug")), title: String(form.get("title")), description: String(form.get("description")) });
  };
  return <form className="cmsForm" onSubmit={(event) => void submit(event)}>
    <label className="cmsField">Slug<input required name="slug" pattern="[a-z0-9-]+" placeholder="module-9" /></label>
    <label className="cmsField">Amharic title<input required name="title" /></label>
    <label className="cmsField full">Description<textarea name="description" /></label>
    <div className="cmsActions">
      <button type="button" className="cmsSecondary" onClick={onCancel}>Cancel</button>
      <button className="cmsPrimary" disabled={disabled}>Add module draft</button>
    </div>
  </form>;
}

function LessonForm({ disabled, onSubmit, onCancel }: { disabled: boolean; onCancel: () => void; onSubmit: (data: { slug: string; title: string; content: string }) => Promise<void> }) {
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    await onSubmit({ slug: String(form.get("slug")), title: String(form.get("title")), content: String(form.get("content")) });
  };
  return <form className="cmsForm" onSubmit={(event) => void submit(event)}>
    <label className="cmsField">Slug<input required name="slug" pattern="[a-z0-9-]+" placeholder="lesson-name" /></label>
    <label className="cmsField">Amharic title<input required name="title" /></label>
    <label className="cmsField full">Lesson body (plain text)<textarea required name="content" /></label>
    <div className="cmsActions">
      <button type="button" className="cmsSecondary" onClick={onCancel}>Cancel</button>
      <button className="cmsPrimary" disabled={disabled}>Add lesson draft</button>
    </div>
  </form>;
}
