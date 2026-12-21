"use client";

import {
  Archive,
  ArchiveRestore,
  ArrowDown,
  ArrowUp,
  BookOpen,
  Brain,
  ClipboardCheck,
  Eye,
  Lock,
  Unlock,
  Lightbulb,
  Pencil,
  Plus,
  Save,
  Send,
  Trash2,
} from "lucide-react";
import { FormEvent, Fragment, useCallback, useEffect, useState } from "react";
import { AdminApiError, adminApi } from "../../lib/api";
import { CmsDrawer } from "./cms-drawer";
import { PaginationControls, usePagination } from "./cms-pagination";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../components/ui/table";

type Translation = {
  locale: string;
  title: string;
  description?: string | null;
  introduction?: string | null;
  contentBlocks?: unknown;
  keyTakeaway?: string | null;
  objectives?: unknown;
};
type Course = {
  id: string;
  slug: string;
  order: number;
  status: string;
  translations: Translation[];
  modules?: ModuleResource[];
};
type TopicResource = {
  id: string;
  slug: string;
  order: number;
  status: string;
  createdAt?: string;
  updatedAt?: string;
  translations: Translation[];
  _count?: { modules: number };
};
type ModuleResource = {
  id: string;
  courseId: string;
  slug: string;
  order: number;
  estimatedDuration?: number | null;
  status: string;
  cardFlow?: ModuleFlowCard[];
  translations: Translation[];
  topics?: Array<{
    moduleId: string;
    topicId: string;
    topic: TopicResource;
  }>;
  course?: Course;
  _count?: { lessons: number };
  lessons?: LessonResource[];
};
type FlowLocale = "am" | "en";
type FlowTranslation = {
  locale: FlowLocale;
  title: string;
  description: string;
};
type ModuleFlowCard = {
  id: string;
  type: "LESSON" | "REFLECTION" | "BRAIN_HACK" | "QUIZ";
  title: string;
  description: string;
  translations?: FlowTranslation[];
  lessonId?: string;
  quizId?: string;
  order?: number;
  contentLocale?: string | null;
  translationFallback?: boolean;
};
type LessonResource = {
  id: string;
  moduleId: string;
  slug: string;
  order: number;
  status: string;
  estimatedDuration: number;
  translations: Translation[];
  module?: ModuleResource & { course?: Course };
  quizzes?: Array<{
    id: string;
    title: string;
    version: number;
    status: string;
  }>;
};

function Page({
  eyebrow,
  title,
  description,
  action,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <main className="cmsPage">
      <header className="cmsPageHeader">
        <div>
          <p className="cmsEyebrow">{eyebrow}</p>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
        {action}
      </header>
      {children}
    </main>
  );
}

function Feedback({
  error,
  notice,
}: {
  error: string | null;
  notice: string | null;
}) {
  return (
    <>
      {error && (
        <p className="cmsError" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="cmsNotice" role="status">
          {notice}
        </p>
      )}
    </>
  );
}

const messageOf = (error: unknown, fallback: string) =>
  error instanceof AdminApiError || error instanceof Error
    ? error.message
    : fallback;

const titleOf = (translations: Translation[], locale = "am") =>
  translations.find((item) => item.locale === locale)?.title ?? "Untitled";

const FLOW_TYPES = ["LESSON", "REFLECTION", "BRAIN_HACK", "QUIZ"] as const;
const FLOW_LOCALES = ["am", "en"] as const;

const flowTypeLabel: Record<ModuleFlowCard["type"], string> = {
  LESSON: "Lesson",
  REFLECTION: "Reflection",
  BRAIN_HACK: "Brain Hack",
  QUIZ: "Quiz",
};

const flowTypeHint: Record<ModuleFlowCard["type"], string> = {
  LESSON: "Link a lesson from this module",
  REFLECTION: "Add a self-reflection prompt",
  BRAIN_HACK: "Add a practical strategy",
  QUIZ: "Link a knowledge check",
};

const flowLocaleLabel: Record<FlowLocale, string> = {
  am: "አማርኛ",
  en: "English",
};

const flowTypeDefaultTitle: Record<
  FlowLocale,
  Record<ModuleFlowCard["type"], string>
> = {
  am: {
    LESSON: "ትምህርት",
    REFLECTION: "ራስ-ነጸብራቅ",
    BRAIN_HACK: "ተግባራዊ ስልት",
    QUIZ: "የእውቀት ማረጋገጫ",
  },
  en: {
    LESSON: "Lesson",
    REFLECTION: "Reflection",
    BRAIN_HACK: "Brain Hack",
    QUIZ: "Quiz",
  },
};

function defaultFlowTranslations(type: ModuleFlowCard["type"]): FlowTranslation[] {
  return FLOW_LOCALES.map((locale) => ({
    locale,
    title: flowTypeDefaultTitle[locale][type],
    description: "",
  }));
}

function normalizeFlowCard(card: ModuleFlowCard): ModuleFlowCard {
  const provided = new Map(
    (card.translations ?? []).map((translation) => [
      translation.locale,
      translation,
    ]),
  );
  const hasTranslations =
    Array.isArray(card.translations) && card.translations.length > 0;
  const baseTitle = card.title ?? "";
  const baseDescription = card.description ?? "";
  const translations = FLOW_LOCALES.map((locale): FlowTranslation => {
    const existing = provided.get(locale);
    if (existing) {
      return {
        locale,
        title: existing.title ?? "",
        description: existing.description ?? "",
      };
    }
    if (hasTranslations) {
      return { locale, title: "", description: "" };
    }
    return {
      locale,
      title:
        locale === "am"
          ? baseTitle || flowTypeDefaultTitle.am[card.type]
          : "",
      description: locale === "am" ? baseDescription : "",
    };
  });
  const amharic = translations.find((item) => item.locale === "am")!;
  return {
    ...card,
    title: amharic.title,
    description: amharic.description,
    translations,
  };
}

function flowTranslation(card: ModuleFlowCard, locale: FlowLocale) {
  return (
    card.translations?.find((item) => item.locale === locale) ?? {
      locale,
      title: locale === "am" ? card.title : "",
      description: locale === "am" ? (card.description ?? "") : "",
    }
  );
}

function FlowTypeIcon({ type }: { type: ModuleFlowCard["type"] }) {
  const Icon =
    type === "LESSON"
      ? BookOpen
      : type === "REFLECTION"
        ? Brain
        : type === "BRAIN_HACK"
          ? Lightbulb
          : ClipboardCheck;
  return <Icon size={16} aria-hidden="true" />;
}

function asFlowCards(value: ModuleFlowCard[] | undefined) {
  return Array.isArray(value) ? value.map(normalizeFlowCard) : [];
}

function flowSignature(cards: ModuleFlowCard[]) {
  return JSON.stringify(
    cards.map((card) => {
      const normalized = normalizeFlowCard(card);
      return {
        id: normalized.id,
        type: normalized.type,
        title: normalized.title,
        description: normalized.description,
        translations: normalized.translations,
        lessonId: normalized.lessonId ?? "",
        quizId: normalized.quizId ?? "",
      };
    }),
  );
}

type FlowLocaleIssue = { title?: string; description?: string };
type FlowIssue = {
  lessonId?: string;
  quizId?: string;
  translations: Partial<Record<FlowLocale, FlowLocaleIssue>>;
};

function flowIssues(cards: ModuleFlowCard[]) {
  const issues: Record<string, FlowIssue> = {};
  for (const card of cards) {
    const issue: FlowIssue = { translations: {} };
    let hasIssue = false;
    for (const locale of FLOW_LOCALES) {
      const translation = flowTranslation(normalizeFlowCard(card), locale);
      const localeIssue: FlowLocaleIssue = {};
      const title = translation.title.trim();
      const description = translation.description.trim();
      if (!title) {
        localeIssue.title = "Add a card title.";
      } else if (title.length > 160) {
        localeIssue.title = "Keep the title within 160 characters.";
      }
      if (description.length > 2000) {
        localeIssue.description = "Keep this within 2000 characters.";
      } else if (
        (card.type === "REFLECTION" || card.type === "BRAIN_HACK") &&
        !description
      ) {
        localeIssue.description =
          card.type === "REFLECTION"
            ? "Write the reflection prompt learners will see."
            : "Write the strategy learners can try.";
      }
      if (Object.keys(localeIssue).length > 0) {
        issue.translations[locale] = localeIssue;
        hasIssue = true;
      }
    }
    if (card.type === "LESSON" && !card.lessonId) {
      issue.lessonId = "Choose a lesson in this module.";
      hasIssue = true;
    }
    if (card.type === "QUIZ" && !card.quizId) {
      issue.quizId = "Choose a quiz in this module.";
      hasIssue = true;
    }
    if (hasIssue) issues[card.id] = issue;
  }
  return issues;
}

function cardsForSave(cards: ModuleFlowCard[]) {
  return cards.map((card) => {
    const normalized = normalizeFlowCard(card);
    const translations = FLOW_LOCALES.map((locale) => {
      const translation = flowTranslation(normalized, locale);
      return {
        locale,
        title: translation.title.trim(),
        description: translation.description.trim(),
      };
    });
    const amharic = translations.find((item) => item.locale === "am")!;
    return {
      id: card.id,
      type: card.type,
      title: amharic.title,
      description: amharic.description,
      translations,
      ...(card.type === "LESSON" && card.lessonId
        ? { lessonId: card.lessonId }
        : {}),
      ...(card.type === "QUIZ" && card.quizId ? { quizId: card.quizId } : {}),
    };
  });
}

function updateFormValues(
  form: HTMLFormElement | null,
  values: Record<string, string>,
) {
  if (!form) return;
  for (const [name, value] of Object.entries(values)) {
    const field = form.elements.namedItem(name);
    if (
      field instanceof HTMLInputElement ||
      field instanceof HTMLTextAreaElement
    )
      field.value = value;
  }
}

export function ModulesPage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [modules, setModules] = useState<ModuleResource[]>([]);
  const [topics, setTopics] = useState<TopicResource[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [activeModule, setActiveModule] = useState<ModuleResource | null>(null);
  const [moduleDrawerMode, setModuleDrawerMode] = useState<
    "view" | "edit" | "status" | null
  >(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const pagination = usePagination(modules);

  const closeModuleDrawer = useCallback(() => {
    setActiveModule(null);
    setModuleDrawerMode(null);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [courseList, moduleList, topicList] = await Promise.all([
        adminApi<Course[]>("/api/v1/admin/courses"),
        adminApi<ModuleResource[]>("/api/v1/admin/modules"),
        adminApi<TopicResource[]>("/api/v1/admin/topics"),
      ]);
      setCourses(courseList);
      setModules(moduleList);
      setTopics(topicList);
    } catch (requestError) {
      setError(messageOf(requestError, "Could not load modules."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const courseId = String(data.get("courseId"));
    const course = courses.find((item) => item.id === courseId);
    if (!course) return;
    setWorking("create");
    setError(null);
    setNotice(null);
    try {
      await adminApi("/api/v1/admin/modules", {
        method: "POST",
        body: JSON.stringify({
          courseId,
          slug: String(data.get("slug")),
          order:
            modules.filter((item) => item.courseId === courseId).length + 1,
          locale: String(data.get("locale")),
          title: String(data.get("title")),
          description: String(data.get("description")),
          objectives: String(data.get("objectives"))
            .split("\n")
            .map((item) => item.trim())
            .filter(Boolean),
          topicIds: data.getAll("topicIds").map(String),
        }),
      });
      form.reset();
      await load();
      setCreateOpen(false);
      setNotice("Module draft created.");
    } catch (requestError) {
      setError(messageOf(requestError, "Could not create the module."));
    } finally {
      setWorking(null);
    }
  };

  const saveTranslation = async (
    event: FormEvent<HTMLFormElement>,
    module: ModuleResource,
  ) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setWorking(module.id);
    setError(null);
    setNotice(null);
    try {
      await adminApi(`/api/v1/admin/modules/${module.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          locale: String(data.get("locale")),
          title: String(data.get("title")),
          description: String(data.get("description")),
          objectives: String(data.get("objectives"))
            .split("\n")
            .map((item) => item.trim())
            .filter(Boolean),
        }),
      });
      await load();
      setNotice(
        "Translation saved as a draft revision. Review and publish it from Revision history.",
      );
      closeModuleDrawer();
    } catch (requestError) {
      setError(
        messageOf(requestError, "Could not save the module translation."),
      );
    } finally {
      setWorking(null);
    }
  };

  const saveSettings = async (
    event: FormEvent<HTMLFormElement>,
    module: ModuleResource,
  ) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const status = String(data.get("status"));
    setWorking(module.id);
    setError(null);
    setNotice(null);
    try {
      await adminApi(`/api/v1/admin/modules/${module.id}/settings`, {
        method: "PATCH",
        body: JSON.stringify({
          order: Number(data.get("order")),
          estimatedDuration: data.get("estimatedDuration")
            ? Number(data.get("estimatedDuration"))
            : null,
          ...(status ? { status } : {}),
          topicIds: data.getAll("topicIds").map(String),
        }),
      });
      await load();
      setNotice("Module settings updated.");
      closeModuleDrawer();
    } catch (requestError) {
      setError(messageOf(requestError, "Could not update module settings."));
    } finally {
      setWorking(null);
    }
  };

  const updateModuleStatus = async (
    module: ModuleResource,
    status: "DRAFT" | "ARCHIVED",
  ) => {
    setWorking(module.id);
    setError(null);
    setNotice(null);
    try {
      await adminApi(`/api/v1/admin/modules/${module.id}/settings`, {
        method: "PATCH",
        body: JSON.stringify({
          order: module.order,
          estimatedDuration: module.estimatedDuration ?? null,
          status,
        }),
      });
      await load();
      setNotice(
        status === "ARCHIVED"
          ? "Module archived."
          : "Module restored as a draft.",
      );
      closeModuleDrawer();
    } catch (requestError) {
      setError(messageOf(requestError, "Could not update the module status."));
    } finally {
      setWorking(null);
    }
  };

  const openModuleDrawer = (
    module: ModuleResource,
    mode: "view" | "edit" | "status",
  ) => {
    setError(null);
    setNotice(null);
    setActiveModule(module);
    setModuleDrawerMode(mode);
  };

  return (
    <Page
      eyebrow="Curriculum"
      title="Modules"
      description="Create and manage modules for courses. Modules contain lessons, quizzes, and other learning activities."
      action={
        <button
          type="button"
          className="cmsPrimary cmsHeaderAction"
          disabled={courses.length === 0}
          onClick={() => {
            setError(null);
            setNotice(null);
            setCreateOpen(true);
          }}
        >
          <Plus size={16} aria-hidden="true" />
          Create module
        </button>
      }
    >
      <Feedback error={error} notice={notice} />
      <div className="cmsStack">
        <section className="cmsCard">
          <div className="cmsCardHeader">
            <div>
              <p className="cmsEyebrow">Library</p>
              <h2>{modules.length} modules</h2>
            </div>
            <button className="cmsSecondary" onClick={() => void load()}>
              Refresh
            </button>
          </div>
          {loading ? (
            <p className="cmsMuted">Loading modules…</p>
          ) : modules.length === 0 ? (
            <p className="cmsMuted">
              No modules found. Use Create module to add one.
            </p>
          ) : (
            <div className="cmsTableWrap">
              <table className="cmsTable">
                <thead>
                  <tr>
                    <th>Module</th>
                    <th>Course</th>
                    <th>Topics</th>
                    <th>Lessons</th>
                    <th>Status</th>
                    <th>Translations</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pagination.items.map((module) => (
                    <tr key={module.id}>
                      <td>
                        <strong>
                          {module.order}. {titleOf(module.translations)}
                        </strong>
                        <small>{module.slug}</small>
                      </td>
                      <td>
                        {module.course?.translations
                          ? titleOf(module.course.translations)
                          : (module.course?.slug ?? module.courseId)}
                      </td>
                      <td>
                        <div className="cmsActions">
                          {module.topics && module.topics.length > 0 ? (
                            module.topics.map(({ topic }) => (
                              <span className="cmsStatus" key={topic.id}>
                                {titleOf(topic.translations)}
                              </span>
                            ))
                          ) : (
                            <span className="cmsMuted">—</span>
                          )}
                        </div>
                      </td>
                      <td>{module._count?.lessons ?? 0}</td>
                      <td>
                        <span className="cmsStatus" data-status={module.status}>
                          {module.status}
                        </span>
                      </td>
                      <td>
                        <div className="cmsActions">
                          {["am", "en"].map((locale) => (
                            <span
                              className="cmsStatus"
                              data-status={
                                module.translations.some(
                                  (item) => item.locale === locale,
                                )
                                  ? "PUBLISHED"
                                  : "DRAFT"
                              }
                              key={locale}
                            >
                              {locale.toUpperCase()}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td>
                        <div className="cmsRowActions">
                          <button
                            type="button"
                            className="cmsIconButton"
                            title="View module"
                            aria-label={`View ${titleOf(module.translations)}`}
                            onClick={() => openModuleDrawer(module, "view")}
                          >
                            <Eye size={17} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="cmsIconButton"
                            title="Edit module"
                            aria-label={`Edit ${titleOf(module.translations)}`}
                            onClick={() => openModuleDrawer(module, "edit")}
                          >
                            <Pencil size={16} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="cmsIconButton"
                            title={
                              module.status === "ARCHIVED"
                                ? "Restore as draft"
                                : "Archive module"
                            }
                            aria-label={`${module.status === "ARCHIVED" ? "Restore" : "Archive"} ${titleOf(module.translations)}`}
                            onClick={() => openModuleDrawer(module, "status")}
                          >
                            {module.status === "ARCHIVED" ? (
                              <ArchiveRestore size={16} aria-hidden="true" />
                            ) : (
                              <Archive size={16} aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <PaginationControls pagination={pagination} />
        </section>
      </div>
      {createOpen && (
        <CmsDrawer
          eyebrow="New module"
          title="Create a module"
          onClose={() => setCreateOpen(false)}
        >
          <Feedback error={error} notice={notice} />
          <form className="cmsForm" onSubmit={(event) => void create(event)}>
            <label className="cmsField">
              Course
              <select name="courseId" required defaultValue="">
                <option value="" disabled>
                  Select a course
                </option>
                {courses.map((course) => (
                  <option key={course.id} value={course.id}>
                    {titleOf(course.translations)} · {course.slug}
                  </option>
                ))}
              </select>
            </label>
            <label className="cmsField">
              Slug
              <input
                name="slug"
                required
                pattern="[a-z0-9-]+"
                placeholder="module-name"
              />
            </label>
            <label className="cmsField">
              Initial language
              <select name="locale" defaultValue="am">
                <option value="am">Amharic</option>
                <option value="en">English</option>
              </select>
            </label>
            <label className="cmsField">
              Title
              <input name="title" required maxLength={160} />
            </label>
            <label className="cmsField full">
              Description
              <textarea name="description" maxLength={3000} />
            </label>
            <label className="cmsField full">
              Objectives, one per line
              <textarea name="objectives" />
            </label>
            <div className="cmsField full">
              <span>Topics</span>
              <div className="cmsCheckRow">
                {topics.map((topic) => (
                  <label className="cmsCheck" key={topic.id}>
                    <input
                      type="checkbox"
                      name="topicIds"
                      value={topic.id}
                    />
                    {titleOf(topic.translations)}
                  </label>
                ))}
              </div>
            </div>
            <div className="cmsActions">
              <button
                type="button"
                className="cmsSecondary"
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </button>
              <button
                className="cmsPrimary"
                disabled={working !== null || courses.length === 0}
              >
                {working === "create" ? "Creating…" : "Create module draft"}
              </button>
            </div>
          </form>
        </CmsDrawer>
      )}
      {activeModule && moduleDrawerMode && (
        <CmsDrawer
          eyebrow={
            moduleDrawerMode === "view"
              ? "Module details"
              : moduleDrawerMode === "edit"
                ? "Edit module"
                : "Module status"
          }
          title={titleOf(activeModule.translations)}
          onClose={closeModuleDrawer}
        >
          <Feedback error={error} notice={notice} />
          {moduleDrawerMode === "view" && (
            <>
              <div className="cmsDrawerMeta">
                <div>
                  <span>Course</span>
                  <strong>
                    {activeModule.course?.translations
                      ? titleOf(activeModule.course.translations)
                      : (activeModule.course?.slug ?? activeModule.courseId)}
                  </strong>
                </div>
                <div>
                  <span>Status</span>
                  <strong>{activeModule.status}</strong>
                </div>
                <div>
                  <span>Order</span>
                  <strong>{activeModule.order}</strong>
                </div>
                <div>
                  <span>Lessons</span>
                  <strong>{activeModule._count?.lessons ?? 0}</strong>
                </div>
              </div>
              <p className="cmsMuted">Slug: {activeModule.slug}</p>
              {activeModule.topics && activeModule.topics.length > 0 && (
                <p className="cmsMuted">
                  Topics:{" "}
                  {activeModule.topics
                    .map(({ topic }) => titleOf(topic.translations))
                    .join(", ")}
                </p>
              )}
              {activeModule.translations.map((translation) => (
                <section className="cmsDrawerSection" key={translation.locale}>
                  <div className="cmsDrawerSectionHeader">
                    <h3>{translation.title}</h3>
                    <span className="cmsStatus">
                      {translation.locale.toUpperCase()}
                    </span>
                  </div>
                  {translation.description && (
                    <p className="cmsDrawerText">{translation.description}</p>
                  )}
                  {Array.isArray(translation.objectives) && (
                    <ul>
                      {translation.objectives.map((objective) => (
                        <li key={objective}>{objective}</li>
                      ))}
                    </ul>
                  )}
                </section>
              ))}
            </>
          )}
          {moduleDrawerMode === "edit" && (
            <>
              <section className="cmsDrawerSection">
                <h3>Edit translation</h3>
                <form
                  className="cmsForm"
                  onSubmit={(event) =>
                    void saveTranslation(event, activeModule)
                  }
                >
                  <label className="cmsField full">
                    Language
                    <select
                      name="locale"
                      defaultValue="am"
                      onChange={(event) => {
                        const translation = activeModule.translations.find(
                          (item) => item.locale === event.target.value,
                        );
                        updateFormValues(event.currentTarget.form, {
                          title: translation?.title ?? "",
                          description: translation?.description ?? "",
                          objectives: Array.isArray(translation?.objectives)
                            ? translation.objectives.join("\n")
                            : "",
                        });
                      }}
                    >
                      <option value="am">Amharic</option>
                      <option value="en">English</option>
                    </select>
                  </label>
                  <label className="cmsField full">
                    Title
                    <input
                      name="title"
                      required
                      defaultValue={
                        activeModule.translations.find(
                          (item) => item.locale === "am",
                        )?.title ?? ""
                      }
                    />
                  </label>
                  <label className="cmsField full">
                    Description
                    <textarea
                      name="description"
                      defaultValue={
                        activeModule.translations.find(
                          (item) => item.locale === "am",
                        )?.description ?? ""
                      }
                    />
                  </label>
                  <label className="cmsField full">
                    Objectives
                    <textarea
                      name="objectives"
                      defaultValue={
                        Array.isArray(
                          activeModule.translations.find(
                            (item) => item.locale === "am",
                          )?.objectives,
                        )
                          ? (
                              activeModule.translations.find(
                                (item) => item.locale === "am",
                              )?.objectives as string[]
                            ).join("\n")
                          : ""
                      }
                    />
                  </label>
                  <div className="cmsActions">
                    <button
                      className="cmsPrimary"
                      disabled={working === activeModule.id}
                    >
                      {working === activeModule.id
                        ? "Saving…"
                        : "Save revision"}
                    </button>
                  </div>
                </form>
              </section>
              <section className="cmsDrawerSection">
                <h3>Settings</h3>
                <form
                  className="cmsForm"
                  onSubmit={(event) => void saveSettings(event, activeModule)}
                >
                  <label className="cmsField full">
                    Order
                    <input
                      name="order"
                      type="number"
                      min="1"
                      max="10000"
                      required
                      defaultValue={activeModule.order}
                    />
                  </label>
                  <label className="cmsField full">
                    Estimated minutes
                    <input
                      name="estimatedDuration"
                      type="number"
                      min="1"
                      max="180"
                      defaultValue={activeModule.estimatedDuration ?? ""}
                    />
                  </label>
                  <div className="cmsField full">
                    <span>Topics</span>
                    <div className="cmsCheckRow">
                      {topics.map((topic) => (
                        <label className="cmsCheck" key={topic.id}>
                          <input
                            type="checkbox"
                            name="topicIds"
                            value={topic.id}
                            defaultChecked={
                              activeModule.topics?.some(
                                (link) => link.topicId === topic.id,
                              ) ?? false
                            }
                          />
                          {titleOf(topic.translations)}
                        </label>
                      ))}
                    </div>
                  </div>
                  <div className="cmsActions">
                    <button
                      className="cmsPrimary"
                      disabled={working === activeModule.id}
                    >
                      {working === activeModule.id
                        ? "Saving…"
                        : "Save settings"}
                    </button>
                  </div>
                </form>
              </section>
            </>
          )}
          {moduleDrawerMode === "status" && (
            <section className="cmsDrawerSection">
              <p className="cmsDrawerText">
                {activeModule.status === "ARCHIVED"
                  ? "Restore this module as a draft?"
                  : "Archive this module? It will no longer be available in published learning paths."}
              </p>
              <div className="cmsActions" style={{ marginTop: 16 }}>
                <button
                  className="cmsSecondary"
                  type="button"
                  onClick={closeModuleDrawer}
                >
                  Cancel
                </button>
                <button
                  className="cmsPrimary"
                  type="button"
                  disabled={working === activeModule.id}
                  onClick={() =>
                    void updateModuleStatus(
                      activeModule,
                      activeModule.status === "ARCHIVED" ? "DRAFT" : "ARCHIVED",
                    )
                  }
                >
                  {working === activeModule.id
                    ? "Saving…"
                    : activeModule.status === "ARCHIVED"
                      ? "Restore as draft"
                      : "Archive module"}
                </button>
              </div>
            </section>
          )}
        </CmsDrawer>
      )}
    </Page>
  );
}

export function ModuleFlowPage() {
  const [modules, setModules] = useState<ModuleResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [flowModule, setFlowModule] = useState<ModuleResource | null>(null);
  const [flowCards, setFlowCards] = useState<ModuleFlowCard[]>([]);
  const [flowLocale, setFlowLocale] = useState<FlowLocale>("am");
  const [flowShowErrors, setFlowShowErrors] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setModules(await adminApi<ModuleResource[]>("/api/v1/admin/modules"));
    } catch (requestError) {
      setError(messageOf(requestError, "Could not load modules."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setFlowModule((current) => {
      if (!current) return current;
      const fresh = modules.find((item) => item.id === current.id);
      if (
        !fresh ||
        (fresh.lessons === current.lessons &&
          fresh.status === current.status &&
          fresh.translations === current.translations &&
          fresh.course === current.course)
      )
        return current;
      return { ...fresh, cardFlow: current.cardFlow };
    });
  }, [modules]);

  const savedFlow = asFlowCards(flowModule?.cardFlow);
  const flowDirty = Boolean(
    flowModule && flowSignature(flowCards) !== flowSignature(savedFlow),
  );
  const cardIssues = flowIssues(flowCards);
  const visibleIssues = flowShowErrors ? cardIssues : {};

  useEffect(() => {
    if (!flowDirty) return;
    const onLeave = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [flowDirty]);

  const selectFlowModule = (moduleId: string) => {
    if (
      flowDirty &&
      !window.confirm("Discard unsaved changes to this learning flow?")
    )
      return;
    const selected = modules.find((item) => item.id === moduleId) ?? null;
    setFlowModule(selected);
    setFlowCards(asFlowCards(selected?.cardFlow));
    setFlowShowErrors(false);
  };

  const saveCardFlow = async () => {
    if (!flowModule) return;
    const issues = flowIssues(flowCards);
    if (Object.keys(issues).length > 0) {
      setFlowShowErrors(true);
      setNotice(null);
      const invalidCard = flowCards.find((card) => issues[card.id]);
      const localeWithIssue = invalidCard
        ? (FLOW_LOCALES.find(
            (locale) => issues[invalidCard.id]?.translations[locale],
          ) ?? flowLocale)
        : flowLocale;
      if (localeWithIssue !== flowLocale) setFlowLocale(localeWithIssue);
      setError("Finish the highlighted cards before saving the learning flow.");
      requestAnimationFrame(() =>
        document
          .querySelector<HTMLElement>("[data-flow-invalid='true']")
          ?.focus(),
      );
      return;
    }
    setWorking(`flow:${flowModule.id}`);
    setError(null);
    try {
      const result = await adminApi<{ cardFlow: ModuleFlowCard[] }>(
        `/api/v1/admin/modules/${flowModule.id}/card-flow`,
        {
          method: "PUT",
          body: JSON.stringify({ cards: cardsForSave(flowCards) }),
        },
      );
      const saved = asFlowCards(result.cardFlow);
      setFlowCards(saved);
      setFlowModule((current) =>
        current ? { ...current, cardFlow: saved } : current,
      );
      setFlowShowErrors(false);
      await load();
      setNotice("Module learning flow saved. Learners will see this sequence.");
    } catch (requestError) {
      setError(messageOf(requestError, "Could not save module flow."));
    } finally {
      setWorking(null);
    }
  };

  const addFlowCard = (type: ModuleFlowCard["type"]) =>
    setFlowCards((cards) => {
      const translations = defaultFlowTranslations(type);
      const amharic = translations.find((item) => item.locale === "am")!;
      return [
        ...cards,
        {
          id: crypto.randomUUID(),
          type,
          title: amharic.title,
          description: amharic.description,
          translations,
        },
      ];
    });

  const updateFlowCard = (id: string, patch: Partial<ModuleFlowCard>) => {
    setFlowCards((items) =>
      items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  };

  const updateFlowTranslation = (
    id: string,
    locale: FlowLocale,
    patch: Partial<Pick<FlowTranslation, "title" | "description">>,
  ) => {
    setFlowCards((items) =>
      items.map((item) => {
        if (item.id !== id) return item;
        const normalized = normalizeFlowCard(item);
        const translations = FLOW_LOCALES.map((itemLocale): FlowTranslation => {
          const current = flowTranslation(normalized, itemLocale);
          return itemLocale === locale
            ? { ...current, ...patch, locale: itemLocale }
            : {
                locale: itemLocale,
                title: current.title,
                description: current.description,
              };
        });
        const amharic = translations.find((itemLocale) => itemLocale.locale === "am")!;
        return {
          ...normalized,
          title: amharic.title,
          description: amharic.description,
          translations,
        };
      }),
    );
  };

  const moveFlowCard = (index: number, direction: -1 | 1) => {
    setFlowCards((items) => {
      const target = index + direction;
      if (target < 0 || target >= items.length) return items;
      const next = [...items];
      const current = next[index];
      const neighbor = next[target];
      if (!current || !neighbor) return items;
      next[index] = neighbor;
      next[target] = current;
      return next;
    });
  };

  const removeFlowCard = (card: ModuleFlowCard) => {
    const name =
      flowTranslation(normalizeFlowCard(card), flowLocale).title.trim() ||
      flowTypeLabel[card.type];
    if (
      !window.confirm(
        `Remove “${name}” from this sequence? The change is kept as a draft until you save.`,
      )
    )
      return;
    setFlowCards((items) => items.filter((item) => item.id !== card.id));
  };

  const lessonLinkCounts = new Map<string, number>();
  const quizLinkCounts = new Map<string, number>();
  for (const card of flowCards) {
    if (card.type === "LESSON" && card.lessonId)
      lessonLinkCounts.set(
        card.lessonId,
        (lessonLinkCounts.get(card.lessonId) ?? 0) + 1,
      );
    if (card.type === "QUIZ" && card.quizId)
      quizLinkCounts.set(
        card.quizId,
        (quizLinkCounts.get(card.quizId) ?? 0) + 1,
      );
  }
  const flowLessons = flowModule?.lessons ?? [];
  const flowQuizzes = flowLessons.flatMap((lesson) =>
    (lesson.quizzes ?? []).map((quiz) => ({
      ...quiz,
      lessonTitle: titleOf(lesson.translations),
    })),
  );
  const savingFlow = working === `flow:${flowModule?.id ?? ""}`;

  return (
    <Page
      eyebrow="Curriculum builder"
      title="Module learning flow"
      description="Arrange lessons, reflections, practical strategies, and knowledge checks in the order learners follow. This follows the curriculum structure in the lesson guide and does not diagnose ADHD."
    >
      <Feedback error={error} notice={notice} />
      {loading ? (
        <p className="cmsMuted">Loading modules…</p>
      ) : (
        <div className="cmsStack">
        <section
          className="cmsCard cmsFlowWorkspace"
          aria-labelledby="flow-heading"
        >
          <div className="cmsFlowHeader">
            <div>
              <p className="cmsEyebrow">Curriculum builder</p>
              <h2 id="flow-heading">Module learning flow</h2>
              <p className="cmsMuted">
                Arrange lessons, reflections, practical strategies, and
                knowledge checks in the order learners follow. This follows the
                curriculum structure in the lesson guide and does not diagnose
                ADHD.
              </p>
            </div>
            {flowModule && (
              <span
                className={`cmsFlowSaveState${flowDirty ? " isDirty" : ""}`}
                role="status"
                aria-live="polite"
              >
                {savingFlow
                  ? "Saving changes"
                  : flowDirty
                    ? "Unsaved changes"
                    : "All changes saved"}
              </span>
            )}
          </div>
          <div className="cmsFlowSelectRow">
            <label className="cmsField">
              Choose module
              <select
                value={flowModule?.id ?? ""}
                onChange={(event) => selectFlowModule(event.target.value)}
              >
                <option value="">Select a module to edit its flow</option>
                {modules.map((item) => (
                  <option key={item.id} value={item.id}>
                    {titleOf(item.translations)} · {item.slug}
                  </option>
                ))}
              </select>
            </label>
            {flowModule && (
              <div className="cmsFlowSummary" aria-live="polite">
                <span>{flowCards.length}</span>
                <small>
                  {flowCards.length === 1
                    ? "card in sequence"
                    : "cards in sequence"}
                </small>
              </div>
            )}
          </div>
          {!flowModule && (
            <p className="cmsFlowPrompt">
              Select a module to arrange its cards. Lesson and quiz cards link
              to items in that module. Reflection and brain-hack cards carry
              their own learner text.
            </p>
          )}
          {flowModule && (
            <div className="cmsFlowBuilder">
              <aside
                className="cmsFlowPalette"
                aria-label="Add a card to the flow"
              >
                <div>
                  <h3>Add to sequence</h3>
                  <p>Choose a card type. It is inserted at the end.</p>
                </div>
                {FLOW_TYPES.map((type) => (
                  <button
                    className={`cmsFlowAdd cmsFlowType-${type.toLowerCase()}`}
                    type="button"
                    key={type}
                    onClick={() => addFlowCard(type)}
                  >
                    <span className="cmsFlowTypeIcon">
                      <FlowTypeIcon type={type} />
                    </span>
                    <span>
                      <strong>{flowTypeLabel[type]}</strong>
                      <small>{flowTypeHint[type]}</small>
                    </span>
                    <Plus size={17} aria-hidden="true" />
                  </button>
                ))}
              </aside>
              <div className="cmsFlowSequence">
                <div className="cmsFlowSequenceHeader">
                  <div>
                    <h3>Learning sequence</h3>
                    <p>
                      Use the arrow buttons to change the order. Each control
                      has a name for keyboard and screen-reader use.
                    </p>
                  </div>
                  <div className="cmsFlowSequenceMeta">
                    <div
                      className="cmsFlowLocaleSwitch"
                      role="group"
                      aria-label="Card language"
                    >
                      {FLOW_LOCALES.map((locale) => {
                        const localeHasIssues = flowCards.some((card) =>
                          Boolean(
                            visibleIssues[card.id]?.translations[locale],
                          ),
                        );
                        return (
                          <button
                            type="button"
                            key={locale}
                            className={
                              flowLocale === locale ? "isActive" : undefined
                            }
                            aria-pressed={flowLocale === locale}
                            onClick={() => setFlowLocale(locale)}
                          >
                            {flowLocaleLabel[locale]}
                            {localeHasIssues && (
                              <span
                                className="cmsFlowLocaleError"
                                aria-label="Has validation issues"
                              >
                                !
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                    {flowDirty && (
                      <span className="cmsFlowDraftDot">Draft edits</span>
                    )}
                  </div>
                </div>
                {flowCards.length === 0 ? (
                  <div className="cmsFlowEmpty" role="status">
                    <div className="cmsFlowEmptyIcon">
                      <BookOpen size={22} aria-hidden="true" />
                    </div>
                    <strong>This module has no cards yet</strong>
                    <p>
                      Add a lesson, reflection, brain hack, or quiz to start the
                      learner journey.
                    </p>
                  </div>
                ) : (
                  <ol className="cmsFlowList">
                    {flowCards.map((card, index) => {
                      const cardIssue = visibleIssues[card.id];
                      const issue = cardIssue ?? {
                        translations: {},
                      };
                      const localeIssue =
                        issue.translations?.[flowLocale] ?? {};
                      const titleErrorId = `flow-${card.id}-${flowLocale}-title-error`;
                      const linkErrorId = `flow-${card.id}-link-error`;
                      const descriptionErrorId = `flow-${card.id}-${flowLocale}-description-error`;
                      const descriptionHintId = `flow-${card.id}-${flowLocale}-description-hint`;
                      const translation = flowTranslation(card, flowLocale);
                      const cardName =
                        translation.title.trim() || flowTypeLabel[card.type];
                      const duplicateLesson =
                        card.type === "LESSON" &&
                        card.lessonId &&
                        (lessonLinkCounts.get(card.lessonId) ?? 0) > 1;
                      const duplicateQuiz =
                        card.type === "QUIZ" &&
                        card.quizId &&
                        (quizLinkCounts.get(card.quizId) ?? 0) > 1;
                      return (
                        <li
                          className={`cmsFlowCard cmsFlowType-${card.type.toLowerCase()}`}
                          key={card.id}
                        >
                          <div className="cmsFlowCardRail" aria-hidden="true">
                            <span className="cmsFlowIndex">
                              {String(index + 1).padStart(2, "0")}
                            </span>
                            <span className="cmsFlowConnector" />
                          </div>
                          <div className="cmsFlowCardBody">
                            <div className="cmsFlowCardHeading">
                              <span className="cmsFlowBadge">
                                <FlowTypeIcon type={card.type} />
                                {flowTypeLabel[card.type]}
                              </span>
                              <div
                                className="cmsFlowCardTools"
                                role="group"
                                aria-label={`Reorder and remove ${cardName}`}
                              >
                                <button
                                  type="button"
                                  className="cmsIconButton"
                                  aria-label={`Move ${cardName} up`}
                                  title="Move up"
                                  disabled={index === 0}
                                  onClick={() => moveFlowCard(index, -1)}
                                >
                                  <ArrowUp size={16} aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  className="cmsIconButton"
                                  aria-label={`Move ${cardName} down`}
                                  title="Move down"
                                  disabled={index === flowCards.length - 1}
                                  onClick={() => moveFlowCard(index, 1)}
                                >
                                  <ArrowDown size={16} aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  className="cmsIconButton cmsFlowDelete"
                                  aria-label={`Remove ${cardName}`}
                                  title="Remove card"
                                  onClick={() => removeFlowCard(card)}
                                >
                                  <Trash2 size={16} aria-hidden="true" />
                                </button>
                              </div>
                            </div>
                            <div className="cmsForm cmsFlowCardFields">
                              <label
                                className={`cmsField${localeIssue.title ? " isInvalid" : ""}`}
                              >
                                Card title · {flowLocaleLabel[flowLocale]}
                                <input
                                  value={translation.title}
                                  maxLength={160}
                                  aria-invalid={
                                    localeIssue.title ? true : undefined
                                  }
                                  aria-describedby={
                                    localeIssue.title ? titleErrorId : undefined
                                  }
                                  data-flow-invalid={
                                    localeIssue.title ? "true" : undefined
                                  }
                                  onChange={(event) =>
                                    updateFlowTranslation(
                                      card.id,
                                      flowLocale,
                                      { title: event.target.value },
                                    )
                                  }
                                />
                                {localeIssue.title && (
                                  <small
                                    className="cmsFieldError"
                                    id={titleErrorId}
                                  >
                                    {localeIssue.title}
                                  </small>
                                )}
                              </label>
                              {card.type === "LESSON" && (
                                <label
                                  className={`cmsField${issue.lessonId ? " isInvalid" : ""}`}
                                >
                                  Linked lesson
                                  <select
                                    value={card.lessonId ?? ""}
                                    aria-invalid={
                                      issue.lessonId ? true : undefined
                                    }
                                    aria-describedby={
                                      issue.lessonId ? linkErrorId : undefined
                                    }
                                    data-flow-invalid={
                                      issue.lessonId ? "true" : undefined
                                    }
                                    onChange={(event) =>
                                      updateFlowCard(card.id, {
                                        lessonId: event.target.value,
                                      })
                                    }
                                  >
                                    <option value="">Select a lesson</option>
                                    {flowLessons.map((lesson) => (
                                      <option key={lesson.id} value={lesson.id}>
                                        {titleOf(lesson.translations)} ·{" "}
                                        {lesson.status}
                                      </option>
                                    ))}
                                  </select>
                                  {flowLessons.length === 0 && (
                                    <small className="cmsFieldHint">
                                      This module has no lessons yet. Create
                                      one, then link it here.
                                    </small>
                                  )}
                                  {issue.lessonId && (
                                    <small
                                      className="cmsFieldError"
                                      id={linkErrorId}
                                    >
                                      {issue.lessonId}
                                    </small>
                                  )}
                                  {duplicateLesson && (
                                    <small className="cmsFieldHint">
                                      This lesson is already used earlier in the
                                      sequence.
                                    </small>
                                  )}
                                </label>
                              )}
                              {card.type === "QUIZ" && (
                                <label
                                  className={`cmsField${issue.quizId ? " isInvalid" : ""}`}
                                >
                                  Linked quiz
                                  <select
                                    value={card.quizId ?? ""}
                                    aria-invalid={
                                      issue.quizId ? true : undefined
                                    }
                                    aria-describedby={
                                      issue.quizId ? linkErrorId : undefined
                                    }
                                    data-flow-invalid={
                                      issue.quizId ? "true" : undefined
                                    }
                                    onChange={(event) =>
                                      updateFlowCard(card.id, {
                                        quizId: event.target.value,
                                      })
                                    }
                                  >
                                    <option value="">Select a quiz</option>
                                    {flowQuizzes.map((quiz) => (
                                      <option key={quiz.id} value={quiz.id}>
                                        {quiz.title} · {quiz.lessonTitle} ·{" "}
                                        {quiz.status}
                                      </option>
                                    ))}
                                  </select>
                                  {flowQuizzes.length === 0 && (
                                    <small className="cmsFieldHint">
                                      This module has no quizzes yet. Add a
                                      knowledge check to a lesson, then link it
                                      here.
                                    </small>
                                  )}
                                  {issue.quizId && (
                                    <small
                                      className="cmsFieldError"
                                      id={linkErrorId}
                                    >
                                      {issue.quizId}
                                    </small>
                                  )}
                                  {duplicateQuiz && (
                                    <small className="cmsFieldHint">
                                      This quiz is already used earlier in the
                                      sequence.
                                    </small>
                                  )}
                                </label>
                              )}
                              <label
                                className={`cmsField full${localeIssue.description ? " isInvalid" : ""}`}
                              >
                                {card.type === "REFLECTION"
                                  ? "Reflection prompt"
                                  : card.type === "BRAIN_HACK"
                                    ? "Strategy content"
                                    : "Card description (optional)"}{" "}
                                · {flowLocaleLabel[flowLocale]}
                                <textarea
                                  rows={3}
                                  maxLength={2000}
                                  value={translation.description}
                                  placeholder={
                                    card.type === "REFLECTION"
                                      ? "Ask what the learner noticed, without labeling or diagnosing them."
                                      : card.type === "BRAIN_HACK"
                                        ? "Describe one practical strategy the learner can try."
                                        : "Optional supporting text shown on this card."
                                  }
                                  aria-invalid={
                                    localeIssue.description ? true : undefined
                                  }
                                  aria-describedby={
                                    localeIssue.description
                                      ? descriptionErrorId
                                      : descriptionHintId
                                  }
                                  data-flow-invalid={
                                    localeIssue.description ? "true" : undefined
                                  }
                                  onChange={(event) =>
                                    updateFlowTranslation(
                                      card.id,
                                      flowLocale,
                                      { description: event.target.value },
                                    )
                                  }
                                />
                                <small
                                  className="cmsFieldHint"
                                  id={descriptionHintId}
                                >
                                  {translation.description.length}/2000
                                  characters
                                </small>
                                {localeIssue.description && (
                                  <small
                                    className="cmsFieldError"
                                    id={descriptionErrorId}
                                  >
                                    {localeIssue.description}
                                  </small>
                                )}
                              </label>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                )}
                <div className="cmsFlowFooter">
                  <span>
                    Saving applies this ordered sequence and its Amharic and
                    English card text for learners. It is stored on the module
                    and does not create a translation revision.
                  </span>
                  <button
                    className="cmsPrimary cmsFlowSave"
                    type="button"
                    disabled={!flowDirty || savingFlow}
                    onClick={() => void saveCardFlow()}
                  >
                    <Save size={16} aria-hidden="true" />
                    {savingFlow ? "Saving flow…" : "Save learning flow"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
        </div>
      )}
    </Page>
  );
}

export function TopicsPage() {
  const [topics, setTopics] = useState<TopicResource[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [topicDrawer, setTopicDrawer] = useState<{
    topic: TopicResource;
    mode: "view" | "edit" | "status" | "delete";
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const pagination = usePagination(topics);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setTopics(await adminApi<TopicResource[]>("/api/v1/admin/topics"));
    } catch (requestError) {
      setError(messageOf(requestError, "Could not load topics."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const translationTitle = (topic: TopicResource, locale: string) =>
    topic.translations.find((item) => item.locale === locale)?.title ?? "";

  const create = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setWorking("create");
    setError(null);
    setNotice(null);
    try {
      await adminApi("/api/v1/admin/topics", {
        method: "POST",
        body: JSON.stringify({
          slug: String(data.get("slug")),
          order: Number(data.get("order")),
          translations: [
            { locale: "am", title: String(data.get("titleAm")) },
            { locale: "en", title: String(data.get("titleEn")) },
          ],
        }),
      });
      form.reset();
      setCreateOpen(false);
      setNotice("Topic created.");
      await load();
    } catch (requestError) {
      setError(messageOf(requestError, "Could not create this topic."));
    } finally {
      setWorking(null);
    }
  };

  const save = async (
    event: FormEvent<HTMLFormElement>,
    topic: TopicResource,
  ) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setWorking(topic.id);
    setError(null);
    setNotice(null);
    try {
      await adminApi(`/api/v1/admin/topics/${topic.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          slug: String(data.get("slug")),
          order: Number(data.get("order")),
          translations: [
            { locale: "am", title: String(data.get("titleAm")) },
            { locale: "en", title: String(data.get("titleEn")) },
          ],
        }),
      });
      setNotice("Topic updated.");
      setTopicDrawer(null);
      await load();
    } catch (requestError) {
      setError(messageOf(requestError, "Could not update this topic."));
    } finally {
      setWorking(null);
    }
  };

  const remove = async (topic: TopicResource) => {
    setWorking(topic.id);
    setError(null);
    setNotice(null);
    try {
      await adminApi(`/api/v1/admin/topics/${topic.id}`, {
        method: "DELETE",
      });
      setNotice("Topic deleted.");
      setTopicDrawer(null);
      await load();
    } catch (requestError) {
      setError(messageOf(requestError, "Could not delete this topic."));
    } finally {
      setWorking(null);
    }
  };

  const updateTopicStatus = async (
    topic: TopicResource,
    status: "PUBLISHED" | "ARCHIVED",
  ) => {
    setWorking(topic.id);
    setError(null);
    setNotice(null);
    try {
      await adminApi(`/api/v1/admin/topics/${topic.id}/settings`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setNotice(
        status === "ARCHIVED"
          ? "Topic archived."
          : "Topic restored and visible to learners.",
      );
      setTopicDrawer(null);
      await load();
    } catch (requestError) {
      setError(messageOf(requestError, "Could not update this topic status."));
    } finally {
      setWorking(null);
    }
  };

  const openTopicDrawer = (
    topic: TopicResource,
    mode: "view" | "edit" | "status" | "delete",
  ) => {
    setError(null);
    setNotice(null);
    setTopicDrawer({ topic, mode });
  };

  const nextOrder =
    topics.reduce((highest, topic) => Math.max(highest, topic.order), 0) + 1;

  return (
    <Page
      eyebrow="Taxonomy"
      title="Topics"
      description="Create and manage topics for courses. Topics are used to group modules and help learners find relevant content."
      action={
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
          Create topic
        </button>
      }
    >
      <Feedback error={error} notice={notice} />
      <div className="cmsStack">
        <section className="cmsCard">
          <div className="cmsCardHeader">
            <div>
              <p className="cmsEyebrow">Catalogue</p>
              <h2>{topics.length} topics</h2>
            </div>
            <button className="cmsSecondary" onClick={() => void load()}>
              Refresh
            </button>
          </div>
          {loading ? (
            <p className="cmsMuted">Loading topics…</p>
          ) : topics.length === 0 ? (
            <p className="cmsMuted">
              No topics found. Use Create topic to add one.
            </p>
          ) : (
            <div className="cmsTableWrap">
              <table className="cmsTable">
                <thead>
                  <tr>
                    <th>Topic</th>
                    <th>Slug</th>
                    <th>Order</th>
                    <th>Modules</th>
                    <th>Status</th>
                    <th>Translations</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pagination.items.map((topic) => (
                    <tr key={topic.id}>
                      <td>
                        <strong>{titleOf(topic.translations)}</strong>
                        <small>{translationTitle(topic, "en") || "—"}</small>
                      </td>
                      <td>{topic.slug}</td>
                      <td>{topic.order}</td>
                      <td>{topic._count?.modules ?? 0}</td>
                      <td>
                        <span className="cmsStatus" data-status={topic.status}>
                          {topic.status}
                        </span>
                      </td>
                      <td>
                        <div className="cmsActions">
                          {["am", "en"].map((locale) => (
                            <span
                              className="cmsStatus"
                              data-status={
                                translationTitle(topic, locale)
                                  ? "PUBLISHED"
                                  : "DRAFT"
                              }
                              key={locale}
                            >
                              {locale.toUpperCase()}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td>
                        <div className="cmsRowActions">
                          <button
                            type="button"
                            className="cmsIconButton"
                            title="View topic"
                            aria-label={`View ${titleOf(topic.translations)}`}
                            onClick={() => openTopicDrawer(topic, "view")}
                          >
                            <Eye size={17} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="cmsIconButton"
                            title="Edit topic"
                            aria-label={`Edit ${titleOf(topic.translations)}`}
                            onClick={() => openTopicDrawer(topic, "edit")}
                          >
                            <Pencil size={16} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="cmsIconButton"
                            title={
                              topic.status === "ARCHIVED"
                                ? "Restore topic"
                                : "Archive topic"
                            }
                            aria-label={`${topic.status === "ARCHIVED" ? "Restore" : "Archive"} ${titleOf(topic.translations)}`}
                            onClick={() => openTopicDrawer(topic, "status")}
                          >
                            {topic.status === "ARCHIVED" ? (
                              <ArchiveRestore size={16} aria-hidden="true" />
                            ) : (
                              <Archive size={16} aria-hidden="true" />
                            )}
                          </button>
                          <button
                            type="button"
                            className="cmsIconButton"
                            title="Delete topic"
                            aria-label={`Delete ${titleOf(topic.translations)}`}
                            onClick={() => openTopicDrawer(topic, "delete")}
                          >
                            <Trash2 size={16} aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <PaginationControls pagination={pagination} />
        </section>
      </div>
      {createOpen && (
        <CmsDrawer
          eyebrow="New topic"
          title="Create a topic"
          onClose={() => setCreateOpen(false)}
        >
          <Feedback error={error} notice={notice} />
          <form className="cmsForm" onSubmit={(event) => void create(event)}>
            <label className="cmsField">
              Slug
              <input
                name="slug"
                required
                pattern="[a-z0-9-]+"
                maxLength={100}
                placeholder="daily-routines"
              />
            </label>
            <label className="cmsField">
              Order
              <input
                name="order"
                type="number"
                min="0"
                max="10000"
                required
                defaultValue={nextOrder}
              />
            </label>
            <label className="cmsField">
              Amharic title
              <input name="titleAm" required maxLength={120} />
            </label>
            <label className="cmsField">
              English title
              <input name="titleEn" required maxLength={120} />
            </label>
            <div className="cmsActions">
              <button
                type="button"
                className="cmsSecondary"
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </button>
              <button className="cmsPrimary" disabled={working !== null}>
                {working === "create" ? "Creating…" : "Create topic"}
              </button>
            </div>
          </form>
        </CmsDrawer>
      )}
      {topicDrawer && (
        <CmsDrawer
          eyebrow={
            topicDrawer.mode === "view"
              ? "Topic details"
              : topicDrawer.mode === "edit"
                ? "Edit topic"
                : topicDrawer.mode === "status"
                  ? "Topic status"
                  : "Delete topic"
          }
          title={titleOf(topicDrawer.topic.translations)}
          onClose={() => setTopicDrawer(null)}
        >
          <Feedback error={error} notice={notice} />
          {topicDrawer.mode === "view" && (
            <>
              <div className="cmsDrawerMeta">
                <div>
                  <span>Order</span>
                  <strong>{topicDrawer.topic.order}</strong>
                </div>
                <div>
                  <span>Modules</span>
                  <strong>{topicDrawer.topic._count?.modules ?? 0}</strong>
                </div>
                <div>
                  <span>Status</span>
                  <strong>{topicDrawer.topic.status}</strong>
                </div>
              </div>
              <p className="cmsMuted">Slug: {topicDrawer.topic.slug}</p>
              {topicDrawer.topic.translations.map((translation) => (
                <section
                  className="cmsDrawerSection"
                  key={translation.locale}
                >
                  <div className="cmsDrawerSectionHeader">
                    <h3>{translation.title}</h3>
                    <span className="cmsStatus">
                      {translation.locale.toUpperCase()}
                    </span>
                  </div>
                </section>
              ))}
            </>
          )}
          {topicDrawer.mode === "edit" && (
            <section className="cmsDrawerSection">
              <form
                className="cmsForm"
                onSubmit={(event) => void save(event, topicDrawer.topic)}
              >
                <label className="cmsField">
                  Slug
                  <input
                    name="slug"
                    required
                    pattern="[a-z0-9-]+"
                    maxLength={100}
                    defaultValue={topicDrawer.topic.slug}
                  />
                </label>
                <label className="cmsField">
                  Order
                  <input
                    name="order"
                    type="number"
                    min="0"
                    max="10000"
                    required
                    defaultValue={topicDrawer.topic.order}
                  />
                </label>
                <label className="cmsField">
                  Amharic title
                  <input
                    name="titleAm"
                    required
                    maxLength={120}
                    defaultValue={translationTitle(topicDrawer.topic, "am")}
                  />
                </label>
                <label className="cmsField">
                  English title
                  <input
                    name="titleEn"
                    required
                    maxLength={120}
                    defaultValue={translationTitle(topicDrawer.topic, "en")}
                  />
                </label>
                <div className="cmsActions">
                  <button
                    className="cmsSecondary"
                    type="button"
                    onClick={() => setTopicDrawer(null)}
                  >
                    Cancel
                  </button>
                  <button
                    className="cmsPrimary"
                    disabled={working === topicDrawer.topic.id}
                  >
                    {working === topicDrawer.topic.id
                      ? "Saving…"
                      : "Save topic"}
                  </button>
                </div>
              </form>
            </section>
          )}
          {topicDrawer.mode === "status" && (
            <section className="cmsDrawerSection">
              <p className="cmsDrawerText">
                {topicDrawer.topic.status === "ARCHIVED"
                  ? "Restore this topic? It will appear in the learner catalog and on its linked modules again."
                  : "Archive this topic? Learners will no longer see it in the catalog or on linked modules. Module content is kept."}
              </p>
              <div className="cmsActions" style={{ marginTop: 16 }}>
                <button
                  className="cmsSecondary"
                  type="button"
                  onClick={() => setTopicDrawer(null)}
                >
                  Cancel
                </button>
                <button
                  className="cmsPrimary"
                  type="button"
                  disabled={working === topicDrawer.topic.id}
                  onClick={() =>
                    void updateTopicStatus(
                      topicDrawer.topic,
                      topicDrawer.topic.status === "ARCHIVED"
                        ? "PUBLISHED"
                        : "ARCHIVED",
                    )
                  }
                >
                  {working === topicDrawer.topic.id
                    ? "Saving…"
                    : topicDrawer.topic.status === "ARCHIVED"
                      ? "Restore topic"
                      : "Archive topic"}
                </button>
              </div>
            </section>
          )}
          {topicDrawer.mode === "delete" && (
            <section className="cmsDrawerSection">
              <p className="cmsDrawerText">
                Delete this topic category? Learners will no longer see it in
                the catalog
                {topicDrawer.topic._count?.modules
                  ? `, and it will be removed from ${topicDrawer.topic._count.modules} ${topicDrawer.topic._count.modules === 1 ? "module" : "modules"}`
                  : ""}
                . Module content itself is not deleted.
              </p>
              <div className="cmsActions" style={{ marginTop: 16 }}>
                <button
                  className="cmsSecondary"
                  type="button"
                  onClick={() => setTopicDrawer(null)}
                >
                  Cancel
                </button>
                <button
                  className="cmsDanger"
                  type="button"
                  disabled={working === topicDrawer.topic.id}
                  onClick={() => void remove(topicDrawer.topic)}
                >
                  {working === topicDrawer.topic.id
                    ? "Deleting…"
                    : "Delete topic"}
                </button>
              </div>
            </section>
          )}
        </CmsDrawer>
      )}
    </Page>
  );
}

export function LessonsPage() {
  const [modules, setModules] = useState<ModuleResource[]>([]);
  const [lessons, setLessons] = useState<LessonResource[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [lessonDrawer, setLessonDrawer] = useState<{
    lesson: LessonResource;
    mode: "view" | "edit" | "status";
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const pagination = usePagination(lessons);

  const closeLessonDrawer = useCallback(() => setLessonDrawer(null), []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [moduleList, lessonList] = await Promise.all([
        adminApi<ModuleResource[]>("/api/v1/admin/modules"),
        adminApi<LessonResource[]>("/api/v1/admin/lessons"),
      ]);
      setModules(moduleList);
      setLessons(lessonList);
    } catch (requestError) {
      setError(messageOf(requestError, "Could not load lessons."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const moduleId = String(data.get("moduleId"));
    setWorking("create");
    setError(null);
    setNotice(null);
    try {
      await adminApi("/api/v1/admin/lessons", {
        method: "POST",
        body: JSON.stringify({
          moduleId,
          slug: String(data.get("slug")),
          order:
            lessons.filter((lesson) => lesson.moduleId === moduleId).length + 1,
          estimatedDuration: Number(data.get("estimatedDuration")),
          locale: String(data.get("locale")),
          title: String(data.get("title")),
          introduction: String(data.get("introduction")) || null,
          contentBlocks: buildLessonContentBlocks({
            objectives: String(data.get("objectives") ?? ""),
            content: String(data.get("content") ?? ""),
            examples: String(data.get("examples") ?? ""),
            exercise: String(data.get("exercise") ?? ""),
            reflections: String(data.get("reflections") ?? ""),
            keyTakeaway: String(data.get("keyTakeaway") ?? ""),
          }),
          keyTakeaway: String(data.get("keyTakeaway")) || null,
        }),
      });
      form.reset();
      await load();
      setCreateOpen(false);
      setNotice("Lesson draft created.");
    } catch (requestError) {
      setError(messageOf(requestError, "Could not create the lesson."));
    } finally {
      setWorking(null);
    }
  };

  const saveTranslation = async (
    event: FormEvent<HTMLFormElement>,
    lesson: LessonResource,
  ) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setWorking(lesson.id);
    setError(null);
    setNotice(null);
    const locale = String(data.get("locale"));
    const existingTranslation = lesson.translations.find(
      (item) => item.locale === locale,
    );
    try {
      await adminApi(`/api/v1/admin/lessons/${lesson.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          locale,
          title: String(data.get("title")),
          introduction: String(data.get("introduction")) || null,
          contentBlocks: buildLessonContentBlocks({
            objectives: String(data.get("objectives") ?? ""),
            content: String(data.get("content") ?? ""),
            examples: String(data.get("examples") ?? ""),
            exercise: String(data.get("exercise") ?? ""),
            reflections: String(data.get("reflections") ?? ""),
            keyTakeaway: String(data.get("keyTakeaway") ?? ""),
            existing: existingTranslation,
          }),
          keyTakeaway: String(data.get("keyTakeaway")) || null,
        }),
      });
      await load();
      setNotice(
        "Lesson translation saved as a draft revision. Review and publish it from Revision history.",
      );
      closeLessonDrawer();
    } catch (requestError) {
      setError(
        messageOf(requestError, "Could not save the lesson translation."),
      );
    } finally {
      setWorking(null);
    }
  };

  const saveSettings = async (
    event: FormEvent<HTMLFormElement>,
    lesson: LessonResource,
  ) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const status = String(data.get("status"));
    setWorking(lesson.id);
    setError(null);
    setNotice(null);
    try {
      await adminApi(`/api/v1/admin/lessons/${lesson.id}/settings`, {
        method: "PATCH",
        body: JSON.stringify({
          order: Number(data.get("order")),
          estimatedDuration: Number(data.get("estimatedDuration")),
          ...(status ? { status } : {}),
        }),
      });
      await load();
      setNotice("Lesson settings updated.");
      closeLessonDrawer();
    } catch (requestError) {
      setError(messageOf(requestError, "Could not update lesson settings."));
    } finally {
      setWorking(null);
    }
  };

  const updateLessonStatus = async (
    lesson: LessonResource,
    status: "DRAFT" | "ARCHIVED",
  ) => {
    setWorking(lesson.id);
    setError(null);
    setNotice(null);
    try {
      await adminApi(`/api/v1/admin/lessons/${lesson.id}/settings`, {
        method: "PATCH",
        body: JSON.stringify({
          order: lesson.order,
          estimatedDuration: lesson.estimatedDuration,
          status,
        }),
      });
      await load();
      setNotice(
        status === "ARCHIVED"
          ? "Lesson archived."
          : "Lesson restored as a draft.",
      );
      closeLessonDrawer();
    } catch (requestError) {
      setError(messageOf(requestError, "Could not update the lesson status."));
    } finally {
      setWorking(null);
    }
  };

  const openLessonDrawer = (
    lesson: LessonResource,
    mode: "view" | "edit" | "status",
  ) => {
    setError(null);
    setNotice(null);
    setLessonDrawer({ lesson, mode });
  };

  const editLessonValues = lessonFormValues(
    lessonDrawer?.lesson.translations.find((item) => item.locale === "am"),
  );

  return (
    <Page
      eyebrow="Curriculum"
      title="Lessons"
      description="Write learning content, configure reading time, and prepare language-specific lesson revisions."
      action={
        <button
          type="button"
          className="cmsPrimary cmsHeaderAction"
          disabled={modules.length === 0}
          onClick={() => {
            setError(null);
            setNotice(null);
            setCreateOpen(true);
          }}
        >
          <Plus size={16} aria-hidden="true" />
          Create lesson
        </button>
      }
    >
      <Feedback error={error} notice={notice} />
      <div className="cmsStack">
        <section className="cmsCard">
          <div className="cmsCardHeader">
            <div>
              <p className="cmsEyebrow">Library</p>
              <h2>{lessons.length} lessons</h2>
            </div>
            <button className="cmsSecondary" onClick={() => void load()}>
              Refresh
            </button>
          </div>
          {loading ? (
            <p className="cmsMuted">Loading lessons…</p>
          ) : lessons.length === 0 ? (
            <p className="cmsMuted">
              No lessons found. Use Create lesson to add one.
            </p>
          ) : (
            <div className="cmsTableWrap">
              <table className="cmsTable">
                <thead>
                  <tr>
                    <th>Lesson</th>
                    <th>Module</th>
                    <th>Reading time</th>
                    <th>Status</th>
                    <th>Knowledge checks</th>
                    <th>Translations</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pagination.items.map((lesson) => (
                    <tr key={lesson.id}>
                      <td>
                        <strong>
                          {lesson.order}. {titleOf(lesson.translations)}
                        </strong>
                        <small>{lesson.slug}</small>
                      </td>
                      <td>
                        {lesson.module?.translations
                          ? titleOf(lesson.module.translations)
                          : (lesson.module?.slug ?? lesson.moduleId)}
                      </td>
                      <td>{lesson.estimatedDuration} min</td>
                      <td>
                        <span className="cmsStatus" data-status={lesson.status}>
                          {lesson.status}
                        </span>
                      </td>
                      <td>{lesson.quizzes?.length ?? 0}</td>
                      <td>
                        <div className="cmsActions">
                          {["am", "en"].map((locale) => (
                            <span
                              className="cmsStatus"
                              data-status={
                                lesson.translations.some(
                                  (item) => item.locale === locale,
                                )
                                  ? "PUBLISHED"
                                  : "DRAFT"
                              }
                              key={locale}
                            >
                              {locale.toUpperCase()}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td>
                        <div className="cmsRowActions">
                          <button
                            type="button"
                            className="cmsIconButton"
                            title="View lesson"
                            aria-label={`View ${titleOf(lesson.translations)}`}
                            onClick={() => openLessonDrawer(lesson, "view")}
                          >
                            <Eye size={17} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="cmsIconButton"
                            title="Edit lesson"
                            aria-label={`Edit ${titleOf(lesson.translations)}`}
                            onClick={() => openLessonDrawer(lesson, "edit")}
                          >
                            <Pencil size={16} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="cmsIconButton"
                            title={
                              lesson.status === "ARCHIVED"
                                ? "Restore as draft"
                                : "Archive lesson"
                            }
                            aria-label={`${lesson.status === "ARCHIVED" ? "Restore" : "Archive"} ${titleOf(lesson.translations)}`}
                            onClick={() => openLessonDrawer(lesson, "status")}
                          >
                            {lesson.status === "ARCHIVED" ? (
                              <ArchiveRestore size={16} aria-hidden="true" />
                            ) : (
                              <Archive size={16} aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <PaginationControls pagination={pagination} />
        </section>
      </div>
      {createOpen && (
        <CmsDrawer
          eyebrow="New lesson"
          title="Create a lesson draft"
          onClose={() => setCreateOpen(false)}
        >
          <Feedback error={error} notice={notice} />
          <form className="cmsForm" onSubmit={(event) => void create(event)}>
            <label className="cmsField">
              Module
              <select name="moduleId" required defaultValue="">
                <option value="" disabled>
                  Select a module
                </option>
                {modules.map((module) => (
                  <option key={module.id} value={module.id}>
                    {titleOf(module.translations)} · {module.slug}
                  </option>
                ))}
              </select>
            </label>
            <label className="cmsField">
              Slug
              <input
                name="slug"
                required
                pattern="[a-z0-9-]+"
                placeholder="lesson-name"
              />
            </label>
            <label className="cmsField">
              Initial language
              <select name="locale" defaultValue="am">
                <option value="am">Amharic</option>
                <option value="en">English</option>
              </select>
            </label>
            <label className="cmsField">
              Title
              <input name="title" required maxLength={200} />
            </label>
            <label className="cmsField">
              Estimated minutes
              <input
                name="estimatedDuration"
                type="number"
                min="1"
                max="180"
                defaultValue="7"
                required
              />
            </label>
            <label className="cmsField full">
              Introduction
              <textarea name="introduction" rows={2} />
            </label>
            <label className="cmsField full">
              Learning objectives, one per line
              <textarea
                name="objectives"
                rows={3}
                placeholder="Identify the main idea&#10;Try one practical step"
              />
            </label>
            <label className="cmsField full">
              Main lesson content
              <textarea
                name="content"
                required
                placeholder="Write the lesson body…"
              />
            </label>
            <label className="cmsField full">
              Practical examples, separate with a blank line
              <textarea name="examples" rows={3} />
            </label>
            <label className="cmsField full">
              Practical exercise, separate with a blank line
              <textarea name="exercise" rows={3} />
            </label>
            <label className="cmsField full">
              Reflection prompts, separate with a blank line
              <textarea name="reflections" rows={3} />
            </label>
            <label className="cmsField full">
              Key takeaway
              <textarea name="keyTakeaway" rows={2} />
            </label>
            <div className="cmsActions">
              <button
                type="button"
                className="cmsSecondary"
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </button>
              <button
                className="cmsPrimary"
                disabled={working !== null || modules.length === 0}
              >
                {working === "create" ? "Creating…" : "Create lesson draft"}
              </button>
            </div>
          </form>
        </CmsDrawer>
      )}
      {lessonDrawer?.mode === "view" && (
        <LessonViewDrawer
          lesson={lessonDrawer.lesson}
          onClose={closeLessonDrawer}
        />
      )}
      {lessonDrawer && lessonDrawer.mode !== "view" && (
        <CmsDrawer
          eyebrow={
            lessonDrawer.mode === "edit" ? "Edit lesson" : "Lesson status"
          }
          title={titleOf(lessonDrawer.lesson.translations)}
          onClose={closeLessonDrawer}
        >
          <Feedback error={error} notice={notice} />
          {lessonDrawer.mode === "edit" && (
            <>
              <section className="cmsDrawerSection">
                <h3>Edit translation</h3>
                <form
                  className="cmsForm"
                  onSubmit={(event) =>
                    void saveTranslation(event, lessonDrawer.lesson)
                  }
                >
                  <label className="cmsField full">
                    Language
                    <select
                      name="locale"
                      defaultValue="am"
                      onChange={(event) => {
                        const translation =
                          lessonDrawer.lesson.translations.find(
                            (item) => item.locale === event.target.value,
                          );
                        updateFormValues(
                          event.currentTarget.form,
                          lessonFormValues(translation),
                        );
                      }}
                    >
                      <option value="am">Amharic</option>
                      <option value="en">English</option>
                    </select>
                  </label>
                  <label className="cmsField full">
                    Title
                    <input
                      name="title"
                      required
                      defaultValue={editLessonValues.title}
                    />
                  </label>
                  <label className="cmsField full">
                    Introduction
                    <textarea
                      name="introduction"
                      rows={2}
                      defaultValue={editLessonValues.introduction}
                    />
                  </label>
                  <label className="cmsField full">
                    Learning objectives, one per line
                    <textarea
                      name="objectives"
                      rows={3}
                      defaultValue={editLessonValues.objectives}
                    />
                  </label>
                  <label className="cmsField full">
                    Main lesson content
                    <textarea
                      name="content"
                      required
                      defaultValue={editLessonValues.content}
                    />
                  </label>
                  <label className="cmsField full">
                    Practical examples, separate with a blank line
                    <textarea
                      name="examples"
                      rows={3}
                      defaultValue={editLessonValues.examples}
                    />
                  </label>
                  <label className="cmsField full">
                    Practical exercise, separate with a blank line
                    <textarea
                      name="exercise"
                      rows={3}
                      defaultValue={editLessonValues.exercise}
                    />
                  </label>
                  <label className="cmsField full">
                    Reflection prompts, separate with a blank line
                    <textarea
                      name="reflections"
                      rows={3}
                      defaultValue={editLessonValues.reflections}
                    />
                  </label>
                  <label className="cmsField full">
                    Key takeaway
                    <textarea
                      name="keyTakeaway"
                      rows={2}
                      defaultValue={editLessonValues.keyTakeaway}
                    />
                  </label>
                  <div className="cmsActions">
                    <button
                      className="cmsPrimary"
                      disabled={working === lessonDrawer.lesson.id}
                    >
                      {working === lessonDrawer.lesson.id
                        ? "Saving…"
                        : "Save revision"}
                    </button>
                  </div>
                </form>
              </section>
              <section className="cmsDrawerSection">
                <h3>Settings</h3>
                <form
                  className="cmsForm"
                  onSubmit={(event) =>
                    void saveSettings(event, lessonDrawer.lesson)
                  }
                >
                  <label className="cmsField full">
                    Order
                    <input
                      name="order"
                      type="number"
                      min="1"
                      max="10000"
                      required
                      defaultValue={lessonDrawer.lesson.order}
                    />
                  </label>
                  <label className="cmsField full">
                    Reading minutes
                    <input
                      name="estimatedDuration"
                      type="number"
                      min="1"
                      max="180"
                      required
                      defaultValue={lessonDrawer.lesson.estimatedDuration}
                    />
                  </label>
                  <div className="cmsActions">
                    <button
                      className="cmsPrimary"
                      disabled={working === lessonDrawer.lesson.id}
                    >
                      {working === lessonDrawer.lesson.id
                        ? "Saving…"
                        : "Save settings"}
                    </button>
                  </div>
                </form>
              </section>
            </>
          )}
          {lessonDrawer.mode === "status" && (
            <section className="cmsDrawerSection">
              <p className="cmsDrawerText">
                {lessonDrawer.lesson.status === "ARCHIVED"
                  ? "Restore this lesson as a draft?"
                  : "Archive this lesson? Learners will no longer be able to access it."}
              </p>
              <div className="cmsActions" style={{ marginTop: 16 }}>
                <button
                  className="cmsSecondary"
                  type="button"
                  onClick={closeLessonDrawer}
                >
                  Cancel
                </button>
                <button
                  className="cmsPrimary"
                  type="button"
                  disabled={working === lessonDrawer.lesson.id}
                  onClick={() =>
                    void updateLessonStatus(
                      lessonDrawer.lesson,
                      lessonDrawer.lesson.status === "ARCHIVED"
                        ? "DRAFT"
                        : "ARCHIVED",
                    )
                  }
                >
                  {working === lessonDrawer.lesson.id
                    ? "Saving…"
                    : lessonDrawer.lesson.status === "ARCHIVED"
                      ? "Restore as draft"
                      : "Archive lesson"}
                </button>
              </div>
            </section>
          )}
        </CmsDrawer>
      )}
    </Page>
  );
}

export function RevisionsPage() {
  type Revision = {
    id: string;
    contentType: string;
    contentId: string;
    locale: string;
    version: number;
    status: string;
    payload: Record<string, unknown>;
    createdAt: string;
    author?: { email: string; profile?: { displayName: string | null } | null };
  };
  const [revisions, setRevisions] = useState<Revision[]>([]);
  const [activeRevision, setActiveRevision] = useState<Revision | null>(null);
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const pagination = usePagination(revisions);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const query = filter ? `?status=${encodeURIComponent(filter)}` : "";
      setRevisions(
        await adminApi<Revision[]>(`/api/v1/admin/content/revisions${query}`),
      );
    } catch (requestError) {
      setError(messageOf(requestError, "Could not load revision history."));
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    void load();
  }, [load]);

  const workflow = async (revision: Revision) => {
    const action =
      revision.status === "DRAFT"
        ? "submit-review"
        : revision.status === "IN_REVIEW"
          ? "approve"
          : revision.status === "APPROVED"
            ? "publish"
            : null;
    if (!action) return;
    setWorking(revision.id);
    setError(null);
    setNotice(null);
    try {
      await adminApi(`/api/v1/admin/content/${revision.id}/${action}`, {
        method: "POST",
      });
      setNotice(
        `Revision ${revision.version} ${action.replace("-", " ")} complete.`,
      );
      await load();
      setActiveRevision(null);
    } catch (requestError) {
      setError(messageOf(requestError, "Could not update this revision."));
    } finally {
      setWorking(null);
    }
  };

  return (
    <Page
      eyebrow="Editorial workflow"
      title="Revision history"
      description="Review every content version, its author, locale, and workflow status. Publishing updates learner-facing content without overwriting its earlier revision."
    >
      <Feedback error={error} notice={notice} />
      <section className="cmsCard">
        <div className="cmsCardHeader">
          <div>
            <p className="cmsEyebrow">Content changes</p>
            <h2>{revisions.length} revisions</h2>
          </div>
          <label className="cmsField">
            Filter status
            <select
              className="cmsSelect"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
            >
              <option value="">All statuses</option>
              {["DRAFT", "IN_REVIEW", "APPROVED", "PUBLISHED", "ARCHIVED"].map(
                (status) => (
                  <option key={status}>{status}</option>
                ),
              )}
            </select>
          </label>
        </div>
        {loading ? (
          <p className="cmsMuted">Loading revision history…</p>
        ) : revisions.length === 0 ? (
          <p className="cmsMuted">No revisions match this filter.</p>
        ) : (
          <div className="cmsTableWrap">
            <table className="cmsTable">
              <thead>
                <tr>
                  <th>Content</th>
                  <th>Version</th>
                  <th>Language</th>
                  <th>Author</th>
                  <th>Updated</th>
                  <th>Status / action</th>
                </tr>
              </thead>
              <tbody>
                {pagination.items.map((revision) => {
                  const action =
                    revision.status === "DRAFT"
                      ? "Submit for review"
                      : revision.status === "IN_REVIEW"
                        ? "Approve"
                        : revision.status === "APPROVED"
                          ? "Publish"
                          : null;
                  return (
                    <tr key={revision.id}>
                      <td>
                        <strong>
                          {typeof revision.payload.title === "string"
                            ? revision.payload.title
                            : revision.contentId}
                        </strong>
                        <small>{revision.contentType}</small>
                      </td>
                      <td>v{revision.version}</td>
                      <td>{revision.locale.toUpperCase()}</td>
                      <td>
                        {revision.author?.profile?.displayName ||
                          revision.author?.email ||
                          "—"}
                      </td>
                      <td>{new Date(revision.createdAt).toLocaleString()}</td>
                      <td>
                        <span
                          className="cmsStatus"
                          data-status={revision.status}
                        >
                          {revision.status.replace("_", " ")}
                        </span>
                        {action && (
                          <div className="cmsActions" style={{ marginTop: 8 }}>
                            <button
                              className="cmsSecondary"
                              disabled={working === revision.id}
                              onClick={() => setActiveRevision(revision)}
                            >
                              {action}
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <PaginationControls pagination={pagination} />
      </section>
      {activeRevision && (
        <CmsDrawer
          eyebrow={`${activeRevision.contentType} · ${activeRevision.locale.toUpperCase()} · v${activeRevision.version}`}
          title={
            typeof activeRevision.payload.title === "string"
              ? activeRevision.payload.title
              : "Revision details"
          }
          onClose={() => setActiveRevision(null)}
        >
          <Feedback error={error} notice={notice} />
          <section className="cmsDrawerSection">
            <div className="cmsDrawerMeta">
              <div>
                <span>Status</span>
                <strong>{activeRevision.status.replace("_", " ")}</strong>
              </div>
              <div>
                <span>Author</span>
                <strong>
                  {activeRevision.author?.profile?.displayName ||
                    activeRevision.author?.email ||
                    "—"}
                </strong>
              </div>
              <div>
                <span>Updated</span>
                <strong>
                  {new Date(activeRevision.createdAt).toLocaleString()}
                </strong>
              </div>
            </div>
            <pre className="cmsDrawerPayload">
              {JSON.stringify(activeRevision.payload, null, 2)}
            </pre>
            {(() => {
              const action =
                activeRevision.status === "DRAFT"
                  ? "submit-review"
                  : activeRevision.status === "IN_REVIEW"
                    ? "approve"
                    : activeRevision.status === "APPROVED"
                      ? "publish"
                      : null;
              if (!action) return null;
              const label =
                action === "submit-review"
                  ? "Submit for review"
                  : action === "approve"
                    ? "Approve revision"
                    : "Publish revision";
              return (
                <div className="cmsActions" style={{ marginTop: 16 }}>
                  <button
                    className="cmsPrimary"
                    disabled={working === activeRevision.id}
                    onClick={() => void workflow(activeRevision)}
                  >
                    {working === activeRevision.id ? "Saving…" : label}
                  </button>
                </div>
              );
            })()}
          </section>
        </CmsDrawer>
      )}
    </Page>
  );
}

type QuizQuestionDraft = {
  questionType:
    "SELF_CHECK" | "SINGLE_CHOICE" | "MULTIPLE_CHOICE" | "TRUE_FALSE";
  points: number;
  questionAm: string;
  questionEn: string;
  explanationAm: string;
  explanationEn: string;
  options: Array<{ key: string; am: string; en: string }>;
  correctOptionKeys: string[];
};
type QuizRecord = {
  id: string;
  lessonId: string;
  title: string;
  version: number;
  passingScore: number;
  maxAttempts: number | null;
  status: string;
  _count: { attempts: number };
  lesson: LessonResource;
  questions: Array<{
    questionType: QuizQuestionDraft["questionType"];
    order: number;
    points: number;
    translations: Array<{
      locale: string;
      questionText: string;
      explanation: string | null;
    }>;
    options: Array<{
      optionKey: string;
      isCorrect: boolean;
      order: number;
      translations: Array<{ locale: string; label: string }>;
    }>;
  }>;
};

const blankQuizQuestion = (): QuizQuestionDraft => ({
  questionType: "SELF_CHECK",
  points: 1,
  questionAm: "",
  questionEn: "",
  explanationAm: "",
  explanationEn: "",
  options: [
    { key: "a", am: "", en: "" },
    { key: "b", am: "", en: "" },
  ],
  correctOptionKeys: ["a"],
});

const quizQuestionTypeLabel: Record<
  QuizQuestionDraft["questionType"],
  string
> = {
  SELF_CHECK: "Self reflection",
  SINGLE_CHOICE: "Single choice",
  MULTIPLE_CHOICE: "Multiple choice",
  TRUE_FALSE: "True / false",
};

export function QuizzesPage() {
  const [quizzes, setQuizzes] = useState<QuizRecord[]>([]);
  const [lessons, setLessons] = useState<LessonResource[]>([]);
  const [lessonId, setLessonId] = useState("");
  const [title, setTitle] = useState("");
  const [passingScore, setPassingScore] = useState(70);
  const [maxAttempts, setMaxAttempts] = useState("");
  const [questions, setQuestions] = useState<QuizQuestionDraft[]>([
    blankQuizQuestion(),
  ]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [quizDrawer, setQuizDrawer] = useState<{
    quiz: QuizRecord;
    mode: "view" | "edit" | "publish" | "delete";
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const pagination = usePagination(quizzes);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [quizList, lessonList] = await Promise.all([
        adminApi<QuizRecord[]>("/api/v1/admin/quizzes"),
        adminApi<LessonResource[]>("/api/v1/admin/lessons"),
      ]);
      setQuizzes(quizList);
      setLessons(lessonList);
    } catch (requestError) {
      setError(messageOf(requestError, "Could not load quizzes."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const reset = () => {
    setEditingId(null);
    setCreateOpen(false);
    setQuizDrawer(null);
    setLessonId("");
    setTitle("");
    setPassingScore(70);
    setMaxAttempts("");
    setQuestions([blankQuizQuestion()]);
  };

  const startEdit = (quiz: QuizRecord) => {
    setError(null);
    setNotice(null);
    setCreateOpen(false);
    setQuizDrawer({ quiz, mode: "edit" });
    setEditingId(quiz.id);
    setLessonId(quiz.lessonId);
    setTitle(quiz.title);
    setPassingScore(quiz.passingScore);
    setMaxAttempts(quiz.maxAttempts?.toString() ?? "");
    setQuestions(
      quiz.questions.map((question) => {
        const am = question.translations.find((item) => item.locale === "am");
        const en = question.translations.find((item) => item.locale === "en");
        return {
          questionType: question.questionType,
          points: question.points,
          questionAm: am?.questionText ?? "",
          questionEn: en?.questionText ?? "",
          explanationAm: am?.explanation ?? "",
          explanationEn: en?.explanation ?? "",
          options: question.options.map((option) => ({
            key: option.optionKey,
            am:
              option.translations.find((item) => item.locale === "am")?.label ??
              "",
            en:
              option.translations.find((item) => item.locale === "en")?.label ??
              "",
          })),
          correctOptionKeys: question.options
            .filter((option) => option.isCorrect)
            .map((option) => option.optionKey),
        };
      }),
    );
  };

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const body = {
      ...(!editingId ? { lessonId } : {}),
      title,
      passingScore,
      maxAttempts: maxAttempts ? Number(maxAttempts) : null,
      questions: questions.map((question, index) => ({
        questionType: question.questionType,
        order: index + 1,
        points: question.points,
        translations: [
          {
            locale: "am",
            questionText: question.questionAm,
            explanation: question.explanationAm || null,
          },
          {
            locale: "en",
            questionText: question.questionEn,
            explanation: question.explanationEn || null,
          },
        ].filter((translation) => translation.questionText.trim()),
        options:
          question.questionType === "SELF_CHECK"
            ? []
            : question.options.map((option, optionIndex) => ({
                optionKey: option.key,
                isCorrect: question.correctOptionKeys.includes(option.key),
                order: optionIndex + 1,
                translations: [
                  { locale: "am", label: option.am },
                  { locale: "en", label: option.en },
                ].filter((translation) => translation.label.trim()),
              })),
      })),
    };
    setWorking("save");
    setError(null);
    setNotice(null);
    try {
      await adminApi(
        editingId
          ? `/api/v1/admin/quizzes/${editingId}`
          : "/api/v1/admin/quizzes",
        {
          method: editingId ? "PATCH" : "POST",
          body: JSON.stringify(body),
        },
      );
      setNotice(editingId ? "Quiz updated." : "Quiz draft created.");
      reset();
      await load();
    } catch (requestError) {
      setError(messageOf(requestError, "Could not save this quiz."));
    } finally {
      setWorking(null);
    }
  };

  const publish = async (quiz: QuizRecord) => {
    setWorking(quiz.id);
    setError(null);
    setNotice(null);
    try {
      await adminApi(`/api/v1/admin/quizzes/${quiz.id}/publish`, {
        method: "POST",
      });
      setNotice(`Quiz version ${quiz.version} published.`);
      await load();
      setQuizDrawer(null);
    } catch (requestError) {
      setError(messageOf(requestError, "Could not publish this quiz."));
    } finally {
      setWorking(null);
    }
  };

  const remove = async (quiz: QuizRecord) => {
    setWorking(quiz.id);
    setError(null);
    setNotice(null);
    try {
      await adminApi(`/api/v1/admin/quizzes/${quiz.id}`, {
        method: "DELETE",
      });
      setNotice(`Quiz “${quiz.title}” deleted.`);
      setQuizDrawer(null);
      await load();
    } catch (requestError) {
      setError(messageOf(requestError, "Could not delete this quiz."));
    } finally {
      setWorking(null);
    }
  };

  const updateQuestion = (index: number, patch: Partial<QuizQuestionDraft>) =>
    setQuestions((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...patch } : item,
      ),
    );

  const updateOption = (
    questionIndex: number,
    optionKey: string,
    patch: Partial<{ am: string; en: string }>,
  ) =>
    setQuestions((current) =>
      current.map((question, index) =>
        index === questionIndex
          ? {
              ...question,
              options: question.options.map((option) =>
                option.key === optionKey ? { ...option, ...patch } : option,
              ),
            }
          : question,
      ),
    );

  const addOption = (questionIndex: number) =>
    setQuestions((current) =>
      current.map((question, index) => {
        if (index !== questionIndex || question.options.length >= 20)
          return question;
        const key = "abcdefghijklmnopqrst"
          .split("")
          .find(
            (candidate) =>
              !question.options.some((option) => option.key === candidate),
          );
        return key
          ? {
              ...question,
              options: [...question.options, { key, am: "", en: "" }],
            }
          : question;
      }),
    );

  const removeOption = (questionIndex: number, optionKey: string) =>
    setQuestions((current) =>
      current.map((question, index) => {
        if (index !== questionIndex || question.options.length <= 2)
          return question;
        const options = question.options.filter(
          (option) => option.key !== optionKey,
        );
        let correctOptionKeys = question.correctOptionKeys.filter(
          (key) => key !== optionKey,
        );
        if (
          !correctOptionKeys.length &&
          question.questionType !== "MULTIPLE_CHOICE"
        )
          correctOptionKeys = [options[0].key];
        return { ...question, options, correctOptionKeys };
      }),
    );

  const toggleCorrectOption = (
    questionIndex: number,
    optionKey: string,
    multiple: boolean,
  ) =>
    setQuestions((current) =>
      current.map((question, index) => {
        if (index !== questionIndex) return question;
        const selected = question.correctOptionKeys.includes(optionKey);
        return {
          ...question,
          correctOptionKeys: multiple
            ? selected
              ? question.correctOptionKeys.filter((key) => key !== optionKey)
              : [...question.correctOptionKeys, optionKey]
            : [optionKey],
        };
      }),
    );

  const quizForm = (
    <form className="cmsForm" onSubmit={(event) => void save(event)}>
      {!editingId && (
        <label className="cmsField">
          Lesson
          <select
            required
            value={lessonId}
            onChange={(event) => setLessonId(event.target.value)}
          >
            <option value="">Select a lesson</option>
            {lessons.map((lesson) => (
              <option key={lesson.id} value={lesson.id}>
                {titleOf(lesson.translations)} · {lesson.slug}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="cmsField">
        Quiz title
        <input
          required
          maxLength={200}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      </label>
      <label className="cmsField">
        Passing score (%)
        <input
          type="number"
          min="0"
          max="100"
          required
          value={passingScore}
          onChange={(event) => setPassingScore(Number(event.target.value))}
        />
      </label>
      <label className="cmsField">
        Attempt limit (optional)
        <input
          type="number"
          min="1"
          max="100"
          value={maxAttempts}
          onChange={(event) => setMaxAttempts(event.target.value)}
        />
      </label>
      {questions.map((question, index) => (
        <div className="cmsQuestion full" key={index}>
          <div className="cmsCardHeader">
            <h3>Question {index + 1}</h3>
            {questions.length > 1 && (
              <button
                className="cmsDanger"
                type="button"
                onClick={() =>
                  setQuestions((current) =>
                    current.filter((_, itemIndex) => itemIndex !== index),
                  )
                }
              >
                Remove
              </button>
            )}
          </div>
          <div className="cmsForm">
            <label className="cmsField">
              Type
              <select
                value={question.questionType}
                onChange={(event) => {
                  const questionType = event.target
                    .value as QuizQuestionDraft["questionType"];
                  const options =
                    questionType === "TRUE_FALSE"
                      ? question.options.slice(0, 2)
                      : question.questionType !== "SELF_CHECK" &&
                          question.options.length >= 2
                        ? question.options
                        : [
                            { key: "a", am: "", en: "" },
                            { key: "b", am: "", en: "" },
                          ];
                  updateQuestion(index, {
                    questionType,
                    options,
                    correctOptionKeys:
                      questionType === "MULTIPLE_CHOICE"
                        ? question.correctOptionKeys.length
                          ? question.correctOptionKeys
                          : [options[0].key]
                        : [question.correctOptionKeys[0] ?? options[0].key],
                  });
                }}
              >
                <option value="SELF_CHECK">Self reflection</option>
                <option value="SINGLE_CHOICE">Single choice</option>
                <option value="MULTIPLE_CHOICE">Multiple choice</option>
                <option value="TRUE_FALSE">True / false</option>
              </select>
            </label>
            <label className="cmsField">
              Points
              <input
                type="number"
                min="0"
                max="100"
                value={question.points}
                onChange={(event) =>
                  updateQuestion(index, { points: Number(event.target.value) })
                }
              />
            </label>
            <label className="cmsField">
              Question · Amharic
              <input
                value={question.questionAm}
                onChange={(event) =>
                  updateQuestion(index, { questionAm: event.target.value })
                }
                required
              />
            </label>
            <label className="cmsField">
              Question · English
              <input
                value={question.questionEn}
                onChange={(event) =>
                  updateQuestion(index, { questionEn: event.target.value })
                }
              />
            </label>
            <label className="cmsField full">
              Explanation · Amharic
              <input
                value={question.explanationAm}
                onChange={(event) =>
                  updateQuestion(index, { explanationAm: event.target.value })
                }
              />
            </label>
            <label className="cmsField full">
              Explanation · English
              <input
                value={question.explanationEn}
                onChange={(event) =>
                  updateQuestion(index, { explanationEn: event.target.value })
                }
              />
            </label>
            {question.questionType !== "SELF_CHECK" && (
              <>
                {question.options.map((option, optionIndex) => (
                  <Fragment key={option.key}>
                    <label className="cmsField">
                      Option {optionIndex + 1} · Amharic
                      <input
                        value={option.am}
                        onChange={(event) =>
                          updateOption(index, option.key, {
                            am: event.target.value,
                          })
                        }
                        required
                      />
                    </label>
                    <label className="cmsField">
                      Option {optionIndex + 1} · English
                      <input
                        value={option.en}
                        onChange={(event) =>
                          updateOption(index, option.key, {
                            en: event.target.value,
                          })
                        }
                      />
                    </label>
                    <label className="cmsCheck">
                      <input
                        type={
                          question.questionType === "MULTIPLE_CHOICE"
                            ? "checkbox"
                            : "radio"
                        }
                        name={`correct-option-${index}`}
                        checked={question.correctOptionKeys.includes(
                          option.key,
                        )}
                        onChange={() =>
                          toggleCorrectOption(
                            index,
                            option.key,
                            question.questionType === "MULTIPLE_CHOICE",
                          )
                        }
                      />
                      Correct answer
                    </label>
                    {question.questionType !== "TRUE_FALSE" &&
                      question.options.length > 2 && (
                        <button
                          className="cmsDanger"
                          type="button"
                          onClick={() => removeOption(index, option.key)}
                        >
                          Remove option
                        </button>
                      )}
                  </Fragment>
                ))}
                {question.questionType !== "TRUE_FALSE" && (
                  <button
                    className="cmsSecondary"
                    type="button"
                    disabled={question.options.length >= 20}
                    onClick={() => addOption(index)}
                  >
                    Add answer option
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      ))}
      <div className="cmsActions">
        <button
          type="button"
          className="cmsSecondary"
          onClick={() =>
            setQuestions((current) => [...current, blankQuizQuestion()])
          }
        >
          Add question
        </button>
        <button
          className="cmsPrimary"
          disabled={working !== null || lessons.length === 0}
        >
          {working === "save"
            ? "Saving…"
            : editingId
              ? "Save quiz draft"
              : "Create quiz draft"}
        </button>
      </div>
    </form>
  );

  return (
    <Page
      eyebrow="Learning checks"
      title="Quizzes"
      description="Create quizzes for learners to test their knowledge and understanding of lessons."
      action={
        <button
          type="button"
          className="cmsPrimary cmsHeaderAction"
          disabled={lessons.length === 0}
          onClick={() => {
            setError(null);
            setNotice(null);
            reset();
            setCreateOpen(true);
          }}
        >
          <Plus size={16} aria-hidden="true" />
          Create quiz
        </button>
      }
    >
      <Feedback error={error} notice={notice} />
      <div className="cmsStack">
        <section className="cmsCard">
          <div className="cmsCardHeader">
            <div>
              <p className="cmsEyebrow">Knowledge checks</p>
              <h2>{quizzes.length} quiz versions</h2>
            </div>
            <button className="cmsSecondary" onClick={() => void load()}>
              Refresh
            </button>
          </div>
          {loading ? (
            <p className="cmsMuted">Loading quizzes…</p>
          ) : quizzes.length === 0 ? (
            <p className="cmsMuted">No quiz versions found.</p>
          ) : (
            <div className="cmsTableWrap">
              <table className="cmsTable">
                <thead>
                  <tr>
                    <th>Quiz</th>
                    <th>Lesson</th>
                    <th>Questions</th>
                    <th>Pass mark</th>
                    <th>Attempts</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pagination.items.map((quiz) => (
                    <tr key={quiz.id}>
                      <td>
                        <strong>{quiz.title}</strong>
                        <small>Version {quiz.version}</small>
                      </td>
                      <td>{titleOf(quiz.lesson.translations)}</td>
                      <td>{quiz.questions.length}</td>
                      <td>{quiz.passingScore}%</td>
                      <td>{quiz._count.attempts}</td>
                      <td>
                        <span className="cmsStatus" data-status={quiz.status}>
                          {quiz.status}
                        </span>
                      </td>
                      <td>
                        <div className="cmsRowActions">
                          <button
                            type="button"
                            className="cmsIconButton"
                            title="View quiz"
                            aria-label={`View ${quiz.title}`}
                            onClick={() => {
                              setError(null);
                              setNotice(null);
                              setQuizDrawer({ quiz, mode: "view" });
                            }}
                          >
                            <Eye size={17} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="cmsIconButton"
                            title={
                              quiz._count.attempts > 0
                                ? "Quizzes with learner attempts cannot be edited"
                                : "Edit quiz"
                            }
                            aria-label={`Edit ${quiz.title}`}
                            disabled={quiz._count.attempts > 0}
                            onClick={() => startEdit(quiz)}
                          >
                            <Pencil size={16} aria-hidden="true" />
                          </button>
                          {quiz.status === "DRAFT" && (
                            <button
                              type="button"
                              className="cmsIconButton"
                              title="Publish quiz"
                              aria-label={`Publish ${quiz.title}`}
                              onClick={() => {
                                setError(null);
                                setNotice(null);
                                setQuizDrawer({ quiz, mode: "publish" });
                              }}
                            >
                              <Send size={16} aria-hidden="true" />
                            </button>
                          )}
                          <button
                            type="button"
                            className="cmsIconButton"
                            title={
                              quiz._count.attempts > 0
                                ? "Quizzes with learner attempts cannot be deleted"
                                : "Delete quiz"
                            }
                            aria-label={`Delete ${quiz.title}`}
                            disabled={quiz._count.attempts > 0}
                            onClick={() => {
                              setError(null);
                              setNotice(null);
                              setQuizDrawer({ quiz, mode: "delete" });
                            }}
                          >
                            <Trash2 size={16} aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <PaginationControls pagination={pagination} />
        </section>
      </div>
      {createOpen && (
        <CmsDrawer
          eyebrow="New quiz"
          title="Create quiz version"
          onClose={reset}
        >
          <Feedback error={error} notice={notice} />
          {quizForm}
        </CmsDrawer>
      )}
      {quizDrawer?.mode === "view" && (
        <CmsDrawer
          eyebrow={`Quiz version ${quizDrawer.quiz.version}`}
          title={quizDrawer.quiz.title}
          onClose={() => setQuizDrawer(null)}
        >
          <div className="cmsDrawerMeta">
            <div>
              <span>Lesson</span>
              <strong>{titleOf(quizDrawer.quiz.lesson.translations)}</strong>
            </div>
            <div>
              <span>Status</span>
              <strong>{quizDrawer.quiz.status}</strong>
            </div>
            <div>
              <span>Pass mark</span>
              <strong>{quizDrawer.quiz.passingScore}%</strong>
            </div>
            <div>
              <span>Attempt limit</span>
              <strong>{quizDrawer.quiz.maxAttempts ?? "Unlimited"}</strong>
            </div>
            <div>
              <span>Questions</span>
              <strong>{quizDrawer.quiz.questions.length}</strong>
            </div>
            <div>
              <span>Attempts</span>
              <strong>{quizDrawer.quiz._count.attempts}</strong>
            </div>
          </div>
          {quizDrawer.quiz.questions.map((question, index) => (
            <section
              className="cmsDrawerSection"
              key={`${question.order}-${index}`}
            >
              <div className="cmsDrawerSectionHeader">
                <h3>
                  Question {index + 1} ·{" "}
                  {quizQuestionTypeLabel[question.questionType]}
                </h3>
                <span className="cmsStatus">
                  {question.points}{" "}
                  {question.points === 1 ? "point" : "points"}
                </span>
              </div>
              {question.translations.map((translation) => (
                <div key={translation.locale}>
                  <p className="cmsDrawerText">
                    <strong>{translation.locale.toUpperCase()}:</strong>{" "}
                    {translation.questionText}
                  </p>
                  {translation.explanation && (
                    <p className="cmsDrawerText">
                      <strong>Explanation:</strong> {translation.explanation}
                    </p>
                  )}
                </div>
              ))}
              {question.options.length > 0 && (
                <ul>
                  {question.options.map((option) => (
                    <li key={option.optionKey}>
                      {option.translations
                        .map(
                          (translation) =>
                            `${translation.locale.toUpperCase()}: ${translation.label}`,
                        )
                        .join(" · ")}
                      {option.isCorrect ? " ✓ Correct" : ""}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
          {quizDrawer.quiz.questions.length === 0 && (
            <p className="cmsMuted">This quiz has no questions.</p>
          )}
        </CmsDrawer>
      )}
      {quizDrawer?.mode === "edit" && (
        <CmsDrawer
          eyebrow="Edit quiz"
          title={quizDrawer.quiz.title}
          onClose={reset}
        >
          <Feedback error={error} notice={notice} />
          {quizForm}
        </CmsDrawer>
      )}
      {quizDrawer?.mode === "publish" && (
        <CmsDrawer
          eyebrow={`Quiz version ${quizDrawer.quiz.version}`}
          title="Publish quiz"
          onClose={() => setQuizDrawer(null)}
        >
          <Feedback error={error} notice={notice} />
          <section className="cmsDrawerSection">
            <p className="cmsDrawerText">
              Publish “{quizDrawer.quiz.title}”? Published quiz versions are
              visible to learners.
            </p>
            <div className="cmsActions" style={{ marginTop: 16 }}>
              <button
                className="cmsSecondary"
                type="button"
                onClick={() => setQuizDrawer(null)}
              >
                Cancel
              </button>
              <button
                className="cmsPrimary"
                type="button"
                disabled={working === quizDrawer.quiz.id}
                onClick={() => void publish(quizDrawer.quiz)}
              >
                {working === quizDrawer.quiz.id
                  ? "Publishing…"
                  : "Publish quiz"}
              </button>
            </div>
          </section>
        </CmsDrawer>
      )}
      {quizDrawer?.mode === "delete" && (
        <CmsDrawer
          eyebrow={`Quiz version ${quizDrawer.quiz.version}`}
          title="Delete quiz"
          onClose={() => setQuizDrawer(null)}
        >
          <Feedback error={error} notice={notice} />
          <section className="cmsDrawerSection">
            <p className="cmsDrawerText">
              Delete “{quizDrawer.quiz.title}”? This removes the quiz version
              and its {quizDrawer.quiz.questions.length}{" "}
              {quizDrawer.quiz.questions.length === 1
                ? "question"
                : "questions"}
              {"."} This cannot be undone.
            </p>
            <div className="cmsActions" style={{ marginTop: 16 }}>
              <button
                className="cmsSecondary"
                type="button"
                onClick={() => setQuizDrawer(null)}
              >
                Cancel
              </button>
              <button
                className="cmsDanger"
                type="button"
                disabled={working === quizDrawer.quiz.id}
                onClick={() => void remove(quizDrawer.quiz)}
              >
                {working === quizDrawer.quiz.id
                  ? "Deleting…"
                  : "Delete quiz"}
              </button>
            </div>
          </section>
        </CmsDrawer>
      )}
    </Page>
  );
}

type AssessmentRecord = {
  id: string;
  assessmentType: string;
  title: string;
  description: string;
  version: number;
  status: string;
  scoringConfiguration: unknown;
  _count: { attempts: number };
  sections: Array<{
    title: string;
    description: string | null;
    order: number;
    questions: Array<{
      questionKey: string;
      questionType: string;
      isRequired: boolean;
      order: number;
      scoringWeight: number;
      configuration: unknown;
      translations: Array<{
        locale: string;
        questionText: string;
        helpText: string | null;
      }>;
      options: Array<{
        optionKey: string;
        score: number;
        order: number;
        translations: Array<{ locale: string; label: string }>;
      }>;
    }>;
  }>;
};

const defaultAssessmentSections = JSON.stringify(
  [
    {
      title: "Reflection",
      description: "",
      order: 1,
      questions: [
        {
          questionKey: "reflection-1",
          questionType: "SCALE",
          isRequired: true,
          order: 1,
          scoringWeight: 1,
          configuration: { scale: [0, 1, 2, 3] },
          translations: [
            { locale: "am", questionText: "", helpText: "" },
            { locale: "en", questionText: "", helpText: "" },
          ],
          options: [],
        },
      ],
    },
  ],
  null,
  2,
);

export function AssessmentsPage() {
  const [assessments, setAssessments] = useState<AssessmentRecord[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [assessmentDrawer, setAssessmentDrawer] = useState<{
    assessment: AssessmentRecord;
    mode: "edit" | "publish";
  } | null>(null);
  const [assessmentType, setAssessmentType] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [scoringConfiguration, setScoringConfiguration] = useState(
    '{\n  "method": "weighted_sum"\n}',
  );
  const [sections, setSections] = useState(defaultAssessmentSections);
  const [working, setWorking] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const pagination = usePagination(assessments);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setAssessments(
        await adminApi<AssessmentRecord[]>("/api/v1/admin/assessments"),
      );
    } catch (requestError) {
      setError(messageOf(requestError, "Could not load assessments."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const reset = () => {
    setEditingId(null);
    setCreateOpen(false);
    setAssessmentDrawer(null);
    setAssessmentType("");
    setTitle("");
    setDescription("");
    setScoringConfiguration('{\n  "method": "weighted_sum"\n}');
    setSections(defaultAssessmentSections);
  };

  const edit = (assessment: AssessmentRecord) => {
    setCreateOpen(false);
    setError(null);
    setNotice(null);
    setAssessmentDrawer({ assessment, mode: "edit" });
    setEditingId(assessment.id);
    setAssessmentType(assessment.assessmentType);
    setTitle(assessment.title);
    setDescription(assessment.description);
    setScoringConfiguration(
      JSON.stringify(assessment.scoringConfiguration, null, 2),
    );
    setSections(JSON.stringify(assessment.sections, null, 2));
  };

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    let scoring: unknown;
    let sectionData: unknown;
    try {
      scoring = JSON.parse(scoringConfiguration);
      sectionData = JSON.parse(sections);
    } catch {
      setError(
        "Scoring configuration and section structure must be valid JSON.",
      );
      return;
    }
    setWorking("save");
    setError(null);
    setNotice(null);
    try {
      await adminApi(
        editingId
          ? `/api/v1/admin/assessments/${editingId}`
          : "/api/v1/admin/assessments",
        {
          method: editingId ? "PATCH" : "POST",
          body: JSON.stringify({
            assessmentType,
            title,
            description,
            scoringConfiguration: scoring,
            sections: sectionData,
          }),
        },
      );
      setNotice(
        editingId
          ? "Assessment draft updated."
          : "New assessment version created.",
      );
      reset();
      await load();
    } catch (requestError) {
      setError(messageOf(requestError, "Could not save this assessment."));
    } finally {
      setWorking(null);
    }
  };

  const publish = async (assessment: AssessmentRecord) => {
    setWorking(assessment.id);
    setError(null);
    setNotice(null);
    try {
      await adminApi(`/api/v1/admin/assessments/${assessment.id}/publish`, {
        method: "POST",
      });
      setNotice(`Assessment version ${assessment.version} published.`);
      await load();
      setAssessmentDrawer(null);
    } catch (requestError) {
      setError(messageOf(requestError, "Could not publish the assessment."));
    } finally {
      setWorking(null);
    }
  };

  const assessmentForm = (
    <form className="cmsForm" onSubmit={(event) => void save(event)}>
      <label className="cmsField full">
        Assessment type
        <input
          required
          pattern="[a-z0-9_-]+"
          value={assessmentType}
          onChange={(event) => setAssessmentType(event.target.value)}
          placeholder="wellbeing_reflection"
        />
      </label>
      <label className="cmsField full">
        Title
        <input
          required
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      </label>
      <label className="cmsField full">
        Description
        <textarea
          required
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </label>
      <label className="cmsField full">
        Scoring configuration · JSON
        <textarea
          required
          spellCheck={false}
          value={scoringConfiguration}
          onChange={(event) => setScoringConfiguration(event.target.value)}
        />
      </label>
      <label className="cmsField full">
        Sections and questions · JSON
        <textarea
          required
          spellCheck={false}
          value={sections}
          onChange={(event) => setSections(event.target.value)}
        />
      </label>
      <div className="cmsActions">
        <button className="cmsPrimary" disabled={working !== null}>
          {working === "save"
            ? "Saving…"
            : editingId
              ? "Save draft"
              : "Create version"}
        </button>
      </div>
    </form>
  );

  return (
    <Page
      eyebrow="Self-reflection"
      title="Assessments"
      description="Manage versioned reflection assessments and scoring definitions. Editing is permission-restricted; learner-used versions are immutable."
      action={
        <button
          type="button"
          className="cmsPrimary cmsHeaderAction"
          onClick={() => {
            setError(null);
            setNotice(null);
            reset();
            setCreateOpen(true);
          }}
        >
          <Plus size={16} aria-hidden="true" />
          Create assessment
        </button>
      }
    >
      <Feedback error={error} notice={notice} />
      <div className="cmsStack">
        <section className="cmsCard">
          <div className="cmsCardHeader">
            <div>
              <p className="cmsEyebrow">Version registry</p>
              <h2>{assessments.length} assessment versions</h2>
            </div>
            <button className="cmsSecondary" onClick={() => void load()}>
              Refresh
            </button>
          </div>
          {loading ? (
            <p className="cmsMuted">Loading assessments…</p>
          ) : assessments.length === 0 ? (
            <p className="cmsMuted">
              No assessment definitions are configured.
            </p>
          ) : (
            <div className="cmsTableWrap">
              <table className="cmsTable">
                <thead>
                  <tr>
                    <th>Assessment</th>
                    <th>Version</th>
                    <th>Questions</th>
                    <th>Attempts</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pagination.items.map((assessment) => (
                    <tr key={assessment.id}>
                      <td>
                        <strong>{assessment.title}</strong>
                        <small>{assessment.assessmentType}</small>
                      </td>
                      <td>v{assessment.version}</td>
                      <td>
                        {assessment.sections.reduce(
                          (total, section) => total + section.questions.length,
                          0,
                        )}
                      </td>
                      <td>{assessment._count.attempts}</td>
                      <td>
                        <span
                          className="cmsStatus"
                          data-status={assessment.status}
                        >
                          {assessment.status}
                        </span>
                      </td>
                      <td>
                        <div className="cmsActions">
                          {assessment.status === "DRAFT" && (
                            <>
                              <button
                                className="cmsSecondary"
                                onClick={() => edit(assessment)}
                              >
                                Edit
                              </button>
                              <button
                                className="cmsPrimary"
                                disabled={working === assessment.id}
                                onClick={() =>
                                  setAssessmentDrawer({
                                    assessment,
                                    mode: "publish",
                                  })
                                }
                              >
                                Publish
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <PaginationControls pagination={pagination} />
        </section>
      </div>
      {createOpen && (
        <CmsDrawer
          eyebrow="New assessment"
          title="Create assessment version"
          onClose={reset}
        >
          <Feedback error={error} notice={notice} />
          <p className="cmsMuted">
            Questions and sections use structured JSON so question types,
            localized prompts, options, weights, and scoring configuration
            remain explicit.
          </p>
          {assessmentForm}
        </CmsDrawer>
      )}
      {assessmentDrawer?.mode === "edit" && (
        <CmsDrawer
          eyebrow="Edit assessment draft"
          title={assessmentDrawer.assessment.title}
          onClose={reset}
        >
          <Feedback error={error} notice={notice} />
          <p className="cmsMuted">
            Questions and sections use structured JSON so question types,
            localized prompts, options, weights, and scoring configuration
            remain explicit.
          </p>
          {assessmentForm}
        </CmsDrawer>
      )}
      {assessmentDrawer?.mode === "publish" && (
        <CmsDrawer
          eyebrow={`Assessment version ${assessmentDrawer.assessment.version}`}
          title="Publish assessment"
          onClose={() => setAssessmentDrawer(null)}
        >
          <Feedback error={error} notice={notice} />
          <section className="cmsDrawerSection">
            <p className="cmsDrawerText">
              Publish “{assessmentDrawer.assessment.title}”? This makes the
              assessment available to learners.
            </p>
            <div className="cmsActions" style={{ marginTop: 16 }}>
              <button
                className="cmsSecondary"
                type="button"
                onClick={() => setAssessmentDrawer(null)}
              >
                Cancel
              </button>
              <button
                className="cmsPrimary"
                type="button"
                disabled={working === assessmentDrawer.assessment.id}
                onClick={() => void publish(assessmentDrawer.assessment)}
              >
                {working === assessmentDrawer.assessment.id
                  ? "Publishing…"
                  : "Publish assessment"}
              </button>
            </div>
          </section>
        </CmsDrawer>
      )}
    </Page>
  );
}

type TranslationTarget = {
  id: string;
  type: "course" | "module" | "lesson";
  slug: string;
  title: string;
  parent: string;
  translations: Translation[];
};

type LessonContentBlock = {
  type: string;
  text?: string;
  items?: string[];
  questions?: unknown;
};

type LessonEditableBlockType =
  | "text"
  | "example"
  | "exercise"
  | "reflection"
  | "takeaway";

function lessonBlocks(translation: Translation | undefined): LessonContentBlock[] {
  return Array.isArray(translation?.contentBlocks)
    ? (translation.contentBlocks as LessonContentBlock[])
    : [];
}

function lessonBlockTexts(
  translation: Translation | undefined,
  type: LessonEditableBlockType,
) {
  return lessonBlocks(translation)
    .flatMap((block) =>
      block.type === type && typeof block.text === "string"
        ? [block.text]
        : [],
    )
    .join("\n\n");
}

function lessonObjectivesText(translation: Translation | undefined) {
  return lessonBlocks(translation)
    .flatMap((block) =>
      block.type === "objectives" && Array.isArray(block.items)
        ? block.items
        : [],
    )
    .join("\n");
}

function splitLessonEntries(value: string) {
  return value
    .split(/\n\s*\n/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function lessonFormValues(translation: Translation | undefined) {
  return {
    title: translation?.title ?? "",
    introduction: translation?.introduction ?? "",
    objectives: lessonObjectivesText(translation),
    content: lessonBlockTexts(translation, "text"),
    examples: lessonBlockTexts(translation, "example"),
    exercise: lessonBlockTexts(translation, "exercise"),
    reflections: lessonBlockTexts(translation, "reflection"),
    keyTakeaway:
      translation?.keyTakeaway ??
      lessonBlockTexts(translation, "takeaway"),
  };
}

function buildLessonContentBlocks(input: {
  objectives: string;
  content: string;
  examples: string;
  exercise: string;
  reflections: string;
  keyTakeaway: string;
  existing?: Translation;
}) {
  const blocks: LessonContentBlock[] = [];
  const objectives = input.objectives
    .split("\n")
    .map((item) => item.trim())
    .filter(Boolean);
  if (objectives.length > 0) {
    blocks.push({ type: "objectives", items: objectives });
  }
  const content = input.content.trim();
  if (content) blocks.push({ type: "text", text: content });
  for (const text of splitLessonEntries(input.examples)) {
    blocks.push({ type: "example", text });
  }
  for (const text of splitLessonEntries(input.exercise)) {
    blocks.push({ type: "exercise", text });
  }
  for (const text of splitLessonEntries(input.reflections)) {
    blocks.push({ type: "reflection", text });
  }
  const takeaway = input.keyTakeaway.trim();
  if (takeaway) blocks.push({ type: "takeaway", text: takeaway });
  const editableTypes = new Set([
    "objectives",
    "text",
    "example",
    "exercise",
    "reflection",
    "takeaway",
  ]);
  blocks.push(
    ...lessonBlocks(input.existing).filter(
      (block) => !editableTypes.has(block.type),
    ),
  );
  return blocks;
}

function contentText(translation: Translation | undefined) {
  return lessonBlocks(translation)
    .flatMap((block) => {
      if (block.type === "objectives" && Array.isArray(block.items)) {
        return [`Objectives:\n${block.items.map((item) => `• ${item}`).join("\n")}`];
      }
      if (typeof block.text === "string" && block.text.trim()) {
        return [block.text];
      }
      return [];
    })
    .join("\n\n");
}

function LessonViewDrawer({
  lesson,
  onClose,
}: {
  lesson: LessonResource | null;
  onClose: () => void;
}) {
  if (!lesson) return null;

  const moduleTitle = lesson.module?.translations
    ? titleOf(lesson.module.translations)
    : (lesson.module?.slug ?? lesson.moduleId);

  return (
    <CmsDrawer
      eyebrow="Lesson details"
      title={titleOf(lesson.translations)}
      onClose={onClose}
    >
      <div className="cmsDrawerMeta">
        <div>
          <span>Module</span>
          <strong>{moduleTitle}</strong>
        </div>
        <div>
          <span>Status</span>
          <strong>{lesson.status}</strong>
        </div>
        <div>
          <span>Order</span>
          <strong>{lesson.order}</strong>
        </div>
        <div>
          <span>Reading time</span>
          <strong>{lesson.estimatedDuration} min</strong>
        </div>
        <div>
          <span>Knowledge checks</span>
          <strong>{lesson.quizzes?.length ?? 0}</strong>
        </div>
      </div>
      {lesson.quizzes && lesson.quizzes.length > 0 && (
        <section className="cmsDrawerSection">
          <h3>Knowledge checks</h3>
          <ul>
            {lesson.quizzes.map((quiz) => (
              <li key={quiz.id}>
                {quiz.title} · v{quiz.version} · {quiz.status}
              </li>
            ))}
          </ul>
        </section>
      )}
      {lesson.translations.map((translation) => (
        <section className="cmsDrawerSection" key={translation.locale}>
          <div className="cmsDrawerSectionHeader">
            <h3>{translation.title}</h3>
            <span className="cmsStatus">
              {translation.locale.toUpperCase()}
            </span>
          </div>
          {translation.introduction && (
            <p className="cmsDrawerText">{translation.introduction}</p>
          )}
          <p className="cmsDrawerText">
            {contentText(translation) || "No lesson content."}
          </p>
          {translation.keyTakeaway && (
            <div className="cmsDrawerTakeaway">
              <strong>Key takeaway</strong>
              <p>{translation.keyTakeaway}</p>
            </div>
          )}
        </section>
      ))}
      {lesson.translations.length === 0 && (
        <p className="cmsMuted">No translations are available.</p>
      )}
    </CmsDrawer>
  );
}

function TranslationEditor({
  target,
  locale,
  onSaved,
}: {
  target: TranslationTarget;
  locale: "am" | "en";
  onSaved: () => void;
}) {
  const translation = target.translations.find(
    (item) => item.locale === locale,
  );
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const lessonValues = lessonFormValues(translation);

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setWorking(true);
    setError(null);
    setNotice(null);
    const common = {
      locale,
      title: String(data.get("title")),
    };
    const payload =
      target.type === "course"
        ? { ...common, description: String(data.get("description")) }
        : target.type === "module"
          ? {
              ...common,
              description: String(data.get("description")),
              objectives: String(data.get("objectives"))
                .split("\n")
                .map((item) => item.trim())
                .filter(Boolean),
            }
          : {
              ...common,
              introduction: String(data.get("introduction")) || null,
              contentBlocks: buildLessonContentBlocks({
                objectives: String(data.get("objectives") ?? ""),
                content: String(data.get("content") ?? ""),
                examples: String(data.get("examples") ?? ""),
                exercise: String(data.get("exercise") ?? ""),
                reflections: String(data.get("reflections") ?? ""),
                keyTakeaway: String(data.get("keyTakeaway") ?? ""),
                existing: translation,
              }),
              keyTakeaway: String(data.get("keyTakeaway")) || null,
            };
    try {
      await adminApi(
        `/api/v1/admin/${target.type === "course" ? "courses" : target.type === "module" ? "modules" : "lessons"}/${target.id}`,
        {
          method: "PATCH",
          body: JSON.stringify(payload),
        },
      );
      setNotice(
        "Draft revision created. It is not live until it is approved and published.",
      );
      onSaved();
    } catch (requestError) {
      setError(messageOf(requestError, "Could not save this translation."));
    } finally {
      setWorking(false);
    }
  };

  return (
    <section className="cmsDrawerSection">
      <h3>
        {locale === "am" ? "Amharic" : "English"} ·{" "}
        {translation ? "Edit translation" : "Add translation"}
      </h3>
      <form className="cmsForm" onSubmit={(event) => void save(event)}>
        <label className="cmsField full">
          Title
          <input
            name="title"
            required
            defaultValue={translation?.title ?? ""}
          />
        </label>
        {target.type !== "lesson" && (
          <label className="cmsField full">
            Description
            <textarea
              name="description"
              required
              defaultValue={translation?.description ?? ""}
            />
          </label>
        )}
        {target.type === "module" && (
          <label className="cmsField full">
            Objectives, one per line
            <textarea
              name="objectives"
              defaultValue={
                Array.isArray(translation?.objectives)
                  ? (translation.objectives as string[]).join("\n")
                  : ""
              }
            />
          </label>
        )}
        {target.type === "lesson" && (
          <>
            <label className="cmsField full">
              Introduction
              <textarea
                name="introduction"
                rows={2}
                defaultValue={lessonValues.introduction}
              />
            </label>
            <label className="cmsField full">
              Learning objectives, one per line
              <textarea
                name="objectives"
                rows={3}
                defaultValue={lessonValues.objectives}
              />
            </label>
            <label className="cmsField full">
              Main lesson content
              <textarea
                name="content"
                required
                defaultValue={lessonValues.content}
              />
            </label>
            <label className="cmsField full">
              Practical examples, separate with a blank line
              <textarea
                name="examples"
                rows={3}
                defaultValue={lessonValues.examples}
              />
            </label>
            <label className="cmsField full">
              Practical exercise, separate with a blank line
              <textarea
                name="exercise"
                rows={3}
                defaultValue={lessonValues.exercise}
              />
            </label>
            <label className="cmsField full">
              Reflection prompts, separate with a blank line
              <textarea
                name="reflections"
                rows={3}
                defaultValue={lessonValues.reflections}
              />
            </label>
            <label className="cmsField full">
              Key takeaway
              <textarea
                name="keyTakeaway"
                rows={2}
                defaultValue={lessonValues.keyTakeaway}
              />
            </label>
          </>
        )}
        <div className="cmsActions">
          <button className="cmsPrimary" disabled={working}>
            {working ? "Saving…" : `Save ${locale.toUpperCase()} draft`}
          </button>
        </div>
        {error && (
          <p className="cmsError" role="alert">
            {error}
          </p>
        )}
        {notice && (
          <p className="cmsNotice" role="status">
            {notice}
          </p>
        )}
      </form>
    </section>
  );
}

export function TranslationsPage() {
  const [targets, setTargets] = useState<TranslationTarget[]>([]);
  const [activeTranslation, setActiveTranslation] = useState<{
    target: TranslationTarget;
    locale: "am" | "en";
  } | null>(null);
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [courses, modules, lessons] = await Promise.all([
        adminApi<Course[]>("/api/v1/admin/courses"),
        adminApi<ModuleResource[]>("/api/v1/admin/modules"),
        adminApi<LessonResource[]>("/api/v1/admin/lessons"),
      ]);
      const targets: TranslationTarget[] = [
        ...courses.map((course) => ({
          id: course.id,
          type: "course" as const,
          slug: course.slug,
          title: titleOf(course.translations),
          parent: "Course",
          translations: course.translations,
        })),
        ...modules.map((module) => ({
          id: module.id,
          type: "module" as const,
          slug: module.slug,
          title: titleOf(module.translations),
          parent: module.course?.slug ?? "Course",
          translations: module.translations,
        })),
        ...lessons.map((lesson) => ({
          id: lesson.id,
          type: "lesson" as const,
          slug: lesson.slug,
          title: titleOf(lesson.translations),
          parent: lesson.module?.slug ?? "Module",
          translations: lesson.translations,
        })),
      ];
      setTargets(targets);
    } catch (requestError) {
      setError(messageOf(requestError, "Could not load translations."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const missingEnglish = targets.filter(
    (target) => !target.translations.some((item) => item.locale === "en"),
  ).length;
  const visible = targets.filter(
    (target) =>
      !filter ||
      target.type === filter ||
      target.slug.toLowerCase().includes(filter.toLowerCase()) ||
      target.title.toLowerCase().includes(filter.toLowerCase()),
  );
  const pagination = usePagination(visible);

  return (
    <Page
      eyebrow="Localization"
      title="Translations"
      description="Compare Amharic and English coverage, fill missing translations, and route each change through the editorial workflow."
    >
      <Feedback error={error} notice={null} />
      <section className="cmsCard">
        <div className="cmsCardHeader">
          <div>
            <p className="cmsEyebrow">Coverage</p>
            <h2>{missingEnglish} missing English translations</h2>
          </div>
          <label className="cmsField">
            Filter
            <select
              className="cmsSelect"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
            >
              <option value="">All content</option>
              <option value="course">Courses</option>
              <option value="module">Modules</option>
              <option value="lesson">Lessons</option>
            </select>
          </label>
        </div>
        {loading ? (
          <p className="cmsMuted">Loading translation coverage…</p>
        ) : visible.length === 0 ? (
          <p className="cmsMuted">No content matches this filter.</p>
        ) : (
          <div className="cmsStack">
            {pagination.items.map((target) => (
              <article className="cmsCard" key={`${target.type}-${target.id}`}>
                <div className="cmsCardHeader">
                  <div>
                    <p className="cmsEyebrow">
                      {target.parent} · {target.type}
                    </p>
                    <h3>{target.title}</h3>
                    <p className="cmsMuted">{target.slug}</p>
                  </div>
                  <div className="cmsActions">
                    {["am", "en"].map((locale) => (
                      <span
                        className="cmsStatus"
                        data-status={
                          target.translations.some(
                            (item) => item.locale === locale,
                          )
                            ? "PUBLISHED"
                            : "DRAFT"
                        }
                        key={locale}
                      >
                        {locale.toUpperCase()}{" "}
                        {target.translations.some(
                          (item) => item.locale === locale,
                        )
                          ? "READY"
                          : "MISSING"}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="cmsRowActions">
                  {(["am", "en"] as const).map((locale) => {
                    const hasTranslation = target.translations.some(
                      (item) => item.locale === locale,
                    );
                    return (
                      <button
                        type="button"
                        className="cmsSecondary"
                        key={locale}
                        onClick={() => setActiveTranslation({ target, locale })}
                      >
                        {hasTranslation
                          ? `Edit ${locale.toUpperCase()}`
                          : `Add ${locale.toUpperCase()} translation`}
                      </button>
                    );
                  })}
                </div>
              </article>
            ))}
          </div>
        )}
        <PaginationControls pagination={pagination} />
      </section>
      {activeTranslation && (
        <CmsDrawer
          eyebrow={`${activeTranslation.target.parent} · ${activeTranslation.target.type}`}
          title={`${activeTranslation.target.title} · ${activeTranslation.locale.toUpperCase()}`}
          onClose={() => setActiveTranslation(null)}
        >
          <TranslationEditor
            target={activeTranslation.target}
            locale={activeTranslation.locale}
            onSaved={() => void load()}
          />
        </CmsDrawer>
      )}
    </Page>
  );
}

type MediaAsset = {
  id: string;
  fileName: string;
  mediaType: string;
  mimeType: string;
  url: string;
  altText: string | null;
  sizeBytes: number | null;
  createdAt: string;
};

export function MediaPage() {
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [mediaDrawer, setMediaDrawer] = useState<{
    asset: MediaAsset;
    mode: "view" | "delete";
  } | null>(null);
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const pagination = usePagination(assets);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setAssets(
        await adminApi<MediaAsset[]>(
          `/api/v1/admin/media${filter ? `?type=${encodeURIComponent(filter)}` : ""}`,
        ),
      );
    } catch (requestError) {
      setError(messageOf(requestError, "Could not load the media library."));
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    void load();
  }, [load]);

  const add = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setWorking("add");
    setError(null);
    setNotice(null);
    try {
      await adminApi("/api/v1/admin/media", {
        method: "POST",
        body: JSON.stringify({
          fileName: String(data.get("fileName")),
          mediaType: String(data.get("mediaType")),
          mimeType: String(data.get("mimeType")),
          url: String(data.get("url")),
          altText: String(data.get("altText")) || null,
          sizeBytes: data.get("sizeBytes")
            ? Number(data.get("sizeBytes"))
            : null,
        }),
      });
      form.reset();
      setCreateOpen(false);
      setNotice("Media reference added.");
      await load();
    } catch (requestError) {
      setError(messageOf(requestError, "Could not add this media reference."));
    } finally {
      setWorking(null);
    }
  };

  const remove = async (asset: MediaAsset) => {
    setWorking(asset.id);
    setError(null);
    setNotice(null);
    try {
      await adminApi(`/api/v1/admin/media/${asset.id}`, { method: "DELETE" });
      setNotice("Media reference removed.");
      await load();
      setMediaDrawer(null);
    } catch (requestError) {
      setError(
        messageOf(requestError, "Could not remove this media reference."),
      );
    } finally {
      setWorking(null);
    }
  };

  return (
    <Page
      eyebrow="Assets"
      title="Media library"
      description="Catalog image, audio, video, document, and illustration objects by URL. The API validates category, MIME type, and size; object storage uploads are not configured in this workspace."
      action={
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
          Add media
        </button>
      }
    >
      <Feedback error={error} notice={notice} />
      <div className="cmsStack">
        <section className="cmsCard">
          <div className="cmsCardHeader">
            <div>
              <p className="cmsEyebrow">Stored references</p>
              <h2>{assets.length} media assets</h2>
            </div>
            <label className="cmsField">
              Category filter
              <select
                className="cmsSelect"
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
              >
                <option value="">All media</option>
                {["image", "audio", "video", "document", "illustration"].map(
                  (item) => (
                    <option key={item}>{item}</option>
                  ),
                )}
              </select>
            </label>
          </div>
          {loading ? (
            <p className="cmsMuted">Loading assets…</p>
          ) : assets.length === 0 ? (
            <p className="cmsMuted">No media references found.</p>
          ) : (
            <div className="cmsTableWrap">
              <table className="cmsTable">
                <thead>
                  <tr>
                    <th>Asset</th>
                    <th>Category</th>
                    <th>Format</th>
                    <th>Size</th>
                    <th>Added</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pagination.items.map((asset) => (
                    <tr key={asset.id}>
                      <td>
                        <strong>{asset.fileName}</strong>
                        {asset.altText && <small>{asset.altText}</small>}
                      </td>
                      <td>{asset.mediaType}</td>
                      <td>{asset.mimeType}</td>
                      <td>
                        {asset.sizeBytes
                          ? `${(asset.sizeBytes / 1024).toFixed(0)} KB`
                          : "—"}
                      </td>
                      <td>{new Date(asset.createdAt).toLocaleDateString()}</td>
                      <td>
                        <div className="cmsRowActions">
                          <button
                            type="button"
                            className="cmsIconButton"
                            title="View media reference"
                            aria-label={`View ${asset.fileName}`}
                            onClick={() =>
                              setMediaDrawer({ asset, mode: "view" })
                            }
                          >
                            <Eye size={17} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="cmsIconButton"
                            title="Remove media reference"
                            aria-label={`Remove ${asset.fileName}`}
                            onClick={() =>
                              setMediaDrawer({ asset, mode: "delete" })
                            }
                          >
                            <Trash2 size={16} aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <PaginationControls pagination={pagination} />
        </section>
      </div>
      {createOpen && (
        <CmsDrawer
          eyebrow="New media reference"
          title="Register a media asset"
          onClose={() => setCreateOpen(false)}
        >
          <Feedback error={error} notice={notice} />
          <form className="cmsForm" onSubmit={(event) => void add(event)}>
            <label className="cmsField">
              File name
              <input name="fileName" required maxLength={255} />
            </label>
            <label className="cmsField">
              Category
              <select name="mediaType" defaultValue="image">
                <option value="image">Image</option>
                <option value="audio">Audio</option>
                <option value="video">Video</option>
                <option value="document">Document</option>
                <option value="illustration">Illustration</option>
              </select>
            </label>
            <label className="cmsField">
              MIME type
              <input name="mimeType" required placeholder="image/webp" />
            </label>
            <label className="cmsField">
              File size (bytes)
              <input
                name="sizeBytes"
                type="number"
                min="1"
                max={50 * 1024 * 1024}
              />
            </label>
            <label className="cmsField full">
              Object URL
              <input
                name="url"
                type="url"
                required
                placeholder="https://storage.example.com/…"
              />
            </label>
            <label className="cmsField full">
              Alternative text
              <input name="altText" maxLength={500} />
            </label>
            <div className="cmsActions">
              <button
                type="button"
                className="cmsSecondary"
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </button>
              <button className="cmsPrimary" disabled={working !== null}>
                {working === "add" ? "Adding…" : "Add to library"}
              </button>
            </div>
          </form>
        </CmsDrawer>
      )}
      {mediaDrawer && (
        <CmsDrawer
          eyebrow={
            mediaDrawer.mode === "view"
              ? "Media details"
              : "Remove media reference"
          }
          title={mediaDrawer.asset.fileName}
          onClose={() => setMediaDrawer(null)}
        >
          <Feedback error={error} notice={notice} />
          {mediaDrawer.mode === "view" ? (
            <section className="cmsDrawerSection">
              <div className="cmsDrawerMeta">
                <div>
                  <span>Category</span>
                  <strong>{mediaDrawer.asset.mediaType}</strong>
                </div>
                <div>
                  <span>Format</span>
                  <strong>{mediaDrawer.asset.mimeType}</strong>
                </div>
                <div>
                  <span>Size</span>
                  <strong>
                    {mediaDrawer.asset.sizeBytes
                      ? `${(mediaDrawer.asset.sizeBytes / 1024).toFixed(0)} KB`
                      : "—"}
                  </strong>
                </div>
                <div>
                  <span>Added</span>
                  <strong>
                    {new Date(mediaDrawer.asset.createdAt).toLocaleString()}
                  </strong>
                </div>
              </div>
              {mediaDrawer.asset.altText && (
                <p className="cmsDrawerText">{mediaDrawer.asset.altText}</p>
              )}
              <p className="cmsDrawerText">
                <a
                  href={mediaDrawer.asset.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open object
                </a>
              </p>
            </section>
          ) : (
            <section className="cmsDrawerSection">
              <p className="cmsDrawerText">
                Remove this reference from the library? This does not delete the
                object from storage.
              </p>
              <div className="cmsActions" style={{ marginTop: 16 }}>
                <button
                  className="cmsSecondary"
                  type="button"
                  onClick={() => setMediaDrawer(null)}
                >
                  Cancel
                </button>
                <button
                  className="cmsDanger"
                  type="button"
                  disabled={working === mediaDrawer.asset.id}
                  onClick={() => void remove(mediaDrawer.asset)}
                >
                  {working === mediaDrawer.asset.id
                    ? "Removing…"
                    : "Remove reference"}
                </button>
              </div>
            </section>
          )}
        </CmsDrawer>
      )}
    </Page>
  );
}

type EditorRole = {
  id: string;
  name: string;
  description: string | null;
  userCount: number;
  permissions: Array<{ key: string; description: string | null }>;
};
type EditorUser = {
  id: string;
  email: string;
  status: string;
  createdAt: string;
  profile: { displayName: string | null } | null;
  roles: Array<{ role: { id: string; name: string } }>;
};
type EditorsData = {
  users: EditorUser[];
  roles: EditorRole[];
  permissions: Array<{ key: string; description: string | null }>;
};

type UserDetail = {
  id: string;
  email: string;
  status: string;
  createdAt: string;
  profile: {
    displayName: string;
    preferredLanguage: string;
    timezone: string;
    dateOfBirth: string | null;
    learningPreferences: unknown;
  } | null;
  roles: Array<{ role: { id: string; name: string } }>;
  lessonProgress: Array<{
    status: string;
    completedStages: string[];
    completedAt: string | null;
    updatedAt: string;
    lesson: { id: string; slug: string; translations: Translation[] };
  }>;
  moduleProgress: Array<{
    status: string;
    completionPercentage: number;
    startedAt: string | null;
    completedAt: string | null;
    module: { id: string; slug: string; translations: Translation[] };
  }>;
  assessments: Array<{
    id: string;
    status: string;
    startedAt: string;
    completedAt: string | null;
    assessmentVersion: number;
    assessment: { id: string; title: string; assessmentType: string };
    result: {
      inattentionScore: number;
      hyperactivityScore: number;
      emotionalRegulationScore: number;
      recommendationSummary: string;
      calculatedAt: string;
    } | null;
  }>;
};

export function UsersPage() {
  const [users, setUsers] = useState<EditorUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [selectedUser, setSelectedUser] = useState<UserDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const pagination = usePagination(users);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await adminApi<EditorsData>("/api/v1/admin/editors");
      setUsers(result.users);
    } catch (requestError) {
      setError(messageOf(requestError, "Could not load users."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openUser = async (user: EditorUser) => {
    setSelectedUser(null);
    setDetailError(null);
    setDetailLoading(true);
    try {
      const result = await adminApi<UserDetail>(
        `/api/v1/admin/users/${user.id}`,
      );
      setSelectedUser(result);
    } catch (requestError) {
      setDetailError(messageOf(requestError, "Could not load user details."));
    } finally {
      setDetailLoading(false);
    }
  };

  const toggleStatus = async (user: EditorUser) => {
    setWorking(user.id);
    setError(null);
    setNotice(null);
    try {
      const nextStatus = user.status === "ACTIVE" ? "DISABLED" : "ACTIVE";
      await adminApi(`/api/v1/admin/users/${user.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      setNotice(
        `${user.email} was ${nextStatus === "DISABLED" ? "locked" : "unlocked"}.`,
      );
      await load();
      if (selectedUser?.id === user.id) {
        setSelectedUser((current) =>
          current ? { ...current, status: nextStatus } : current,
        );
      }
    } catch (requestError) {
      setError(messageOf(requestError, "Could not update this user."));
    } finally {
      setWorking(null);
    }
  };

  const lessonTitle = (lesson: {
    translations: Translation[];
    slug: string;
  }) => titleOf(lesson.translations);
  const moduleTitle = (module: {
    translations: Translation[];
    slug: string;
  }) => titleOf(module.translations);

  return (
    <Page
      eyebrow="Access control"
      title="Users"
      description="Registered user accounts, their roles, lesson progress, and assessment data."
      action={
        <button
          type="button"
          className="cmsSecondary cmsHeaderAction"
          disabled={loading}
          onClick={() => void load()}
        >
          Refresh
        </button>
      }
    >
      <Feedback error={error} notice={notice} />
      {loading ? (
        <p className="cmsMuted">Loading users…</p>
      ) : users.length === 0 ? (
        <p className="cmsMuted">No user accounts found.</p>
      ) : (
        <div className="cmsStack">
          <section className="cmsCard">
            <div className="cmsCardHeader">
              <div>
                <p className="cmsEyebrow">Accounts</p>
                <h2>{users.length} users</h2>
              </div>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Account</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Roles</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pagination.items.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell>
                      <strong>
                        {user.profile?.displayName || user.email}
                      </strong>
                    </TableCell>
                    <TableCell>{user.email}</TableCell>
                    <TableCell>
                      <span className="cmsStatus" data-status={user.status}>
                        {user.status}
                      </span>
                    </TableCell>
                    <TableCell>
                      {user.roles
                        .map((assignment) => assignment.role.name)
                        .join(", ") || "No roles assigned"}
                    </TableCell>
                    <TableCell>
                      {new Date(user.createdAt).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <div className="cmsRowActions">
                        <button
                          type="button"
                          className="cmsIconButton"
                          title="View user"
                          aria-label={`View ${user.email}`}
                          onClick={() => void openUser(user)}
                        >
                          <Eye size={17} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="cmsIconButton"
                          title="User details"
                          aria-label={`Details for ${user.email}`}
                          onClick={() => void openUser(user)}
                        >
                          <ClipboardCheck size={17} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="cmsIconButton"
                          title={
                            user.status === "ACTIVE" ? "Lock user" : "Unlock user"
                          }
                          aria-label={`${user.status === "ACTIVE" ? "Lock" : "Unlock"} ${user.email}`}
                          disabled={working === user.id}
                          onClick={() => void toggleStatus(user)}
                        >
                          {user.status === "ACTIVE" ? (
                            <Lock size={17} aria-hidden="true" />
                          ) : (
                            <Unlock size={17} aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <PaginationControls pagination={pagination} />
          </section>
        </div>
      )}
      {(detailLoading || selectedUser || detailError) && (
        <CmsDrawer
          eyebrow="User details"
          title={selectedUser?.email ?? "Loading user"}
          onClose={() => {
            setSelectedUser(null);
            setDetailError(null);
          }}
        >
          {detailLoading ? (
            <p className="cmsMuted">Loading user details…</p>
          ) : detailError ? (
            <p className="cmsError" role="alert">
              {detailError}
            </p>
          ) : selectedUser ? (
            <div className="cmsStack">
              <section className="cmsCard">
                <div className="cmsCardHeader">
                  <div>
                    <p className="cmsEyebrow">Profile</p>
                    <h2>
                      {selectedUser.profile?.displayName || selectedUser.email}
                    </h2>
                  </div>
                </div>
                <dl className="cmsForm">
                  <div>
                    <dt className="cmsEyebrow">Email</dt>
                    <dd>{selectedUser.email}</dd>
                  </div>
                  <div>
                    <dt className="cmsEyebrow">Status</dt>
                    <dd>{selectedUser.status}</dd>
                  </div>
                  <div>
                    <dt className="cmsEyebrow">Created</dt>
                    <dd>
                      {new Date(selectedUser.createdAt).toLocaleString()}
                    </dd>
                  </div>
                  <div>
                    <dt className="cmsEyebrow">Language</dt>
                    <dd>
                      {selectedUser.profile?.preferredLanguage ?? "am"}
                    </dd>
                  </div>
                  <div>
                    <dt className="cmsEyebrow">Timezone</dt>
                    <dd>
                      {selectedUser.profile?.timezone ?? "Africa/Addis_Ababa"}
                    </dd>
                  </div>
                  <div>
                    <dt className="cmsEyebrow">Roles</dt>
                    <dd>
                      {selectedUser.roles
                        .map((assignment) => assignment.role.name)
                        .join(", ") || "No roles assigned"}
                    </dd>
                  </div>
                </dl>
              </section>
              <section className="cmsCard">
                <div className="cmsCardHeader">
                  <div>
                    <p className="cmsEyebrow">Lesson progress</p>
                    <h2>{selectedUser.lessonProgress.length} lessons</h2>
                  </div>
                </div>
                {selectedUser.lessonProgress.length === 0 ? (
                  <p className="cmsMuted">No lesson progress yet.</p>
                ) : (
                  <ul className="cmsAuditList cmsAuditListTwoCol">
                    {selectedUser.lessonProgress.map((progress) => (
                      <li key={`${progress.lesson.id}-${progress.updatedAt}`}>
                        <strong>{lessonTitle(progress.lesson)}</strong>
                        <span>
                          {progress.status} · {progress.completedStages.length} stages
                          completed
                        </span>
                        <small>
                          {progress.completedAt
                            ? `Completed ${new Date(progress.completedAt).toLocaleString()}`
                            : `Updated ${new Date(progress.updatedAt).toLocaleString()}`}
                        </small>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              <section className="cmsCard">
                <div className="cmsCardHeader">
                  <div>
                    <p className="cmsEyebrow">Module progress</p>
                    <h2>{selectedUser.moduleProgress.length} modules</h2>
                  </div>
                </div>
                {selectedUser.moduleProgress.length === 0 ? (
                  <p className="cmsMuted">No module progress yet.</p>
                ) : (
                  <ul className="cmsAuditList cmsAuditListTwoCol">
                    {selectedUser.moduleProgress.map((progress) => (
                      <li key={`${progress.module.id}-${progress.completedAt ?? progress.startedAt}`}>
                        <strong>{moduleTitle(progress.module)}</strong>
                        <span>
                          {progress.status} · {progress.completionPercentage}%
                        </span>
                        <small>
                          {progress.completedAt
                            ? `Completed ${new Date(progress.completedAt).toLocaleString()}`
                            : progress.startedAt
                              ? `Started ${new Date(progress.startedAt).toLocaleString()}`
                              : "Not started"}
                        </small>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              <section className="cmsCard">
                <div className="cmsCardHeader">
                  <div>
                    <p className="cmsEyebrow">Assessment attempts</p>
                    <h2>{selectedUser.assessments.length} attempts</h2>
                  </div>
                </div>
                {selectedUser.assessments.length === 0 ? (
                  <p className="cmsMuted">No assessment attempts yet.</p>
                ) : (
                  <ul className="cmsAuditList">
                    {selectedUser.assessments.map((attempt) => (
                      <li key={attempt.id}>
                        <strong>{attempt.assessment.title}</strong>
                        <span>
                          {attempt.status} · version {attempt.assessmentVersion}
                        </span>
                        <small>
                          {attempt.completedAt
                            ? `Completed ${new Date(attempt.completedAt).toLocaleString()}`
                            : `Started ${new Date(attempt.startedAt).toLocaleString()}`}
                        </small>
                        {attempt.result && (
                          <small>
                            Inattention {attempt.result.inattentionScore},
                            hyperactivity {attempt.result.hyperactivityScore},
                            emotional regulation{" "}
                            {attempt.result.emotionalRegulationScore}
                          </small>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
                         </div>
           ) : null}
         </CmsDrawer>
      )}
    </Page>
  );
}

export function EditorsPage() {
  const [data, setData] = useState<EditorsData>({
    users: [],
    roles: [],
    permissions: [],
  });
  const [selectedRoles, setSelectedRoles] = useState<Record<string, string[]>>(
    {},
  );
  const [createOpen, setCreateOpen] = useState(false);
  const [editorDrawer, setEditorDrawer] = useState<
    | { type: "user"; user: EditorUser }
    | { type: "role"; role: EditorRole }
    | null
  >(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const pagination = usePagination(data.users);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await adminApi<EditorsData>("/api/v1/admin/editors");
      setData(result);
      setSelectedRoles(
        Object.fromEntries(
          result.users.map((user) => [
            user.id,
            user.roles.map((assignment) => assignment.role.id),
          ]),
        ),
      );
    } catch (requestError) {
      setError(messageOf(requestError, "Could not load editors and roles."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const saveUserRoles = async (user: EditorUser) => {
    setWorking(user.id);
    setError(null);
    setNotice(null);
    try {
      await adminApi(`/api/v1/admin/users/${user.id}/roles`, {
        method: "PUT",
        body: JSON.stringify({ roleIds: selectedRoles[user.id] ?? [] }),
      });
      setNotice(`Roles updated for ${user.email}.`);
      await load();
      setEditorDrawer(null);
    } catch (requestError) {
      setError(messageOf(requestError, "Could not update this user's roles."));
    } finally {
      setWorking(null);
    }
  };

  const saveRole = async (
    event: FormEvent<HTMLFormElement>,
    role?: EditorRole,
  ) => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const permissionKeys = formData.getAll("permissionKeys").map(String);
    setWorking(role?.id ?? "new-role");
    setError(null);
    setNotice(null);
    try {
      if (role) {
        await adminApi(`/api/v1/admin/roles/${role.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            description: String(formData.get("description")) || null,
            permissionKeys,
          }),
        });
      } else {
        await adminApi("/api/v1/admin/roles", {
          method: "POST",
          body: JSON.stringify({
            name: String(formData.get("name")),
            description: String(formData.get("description")) || null,
            permissionKeys,
          }),
        });
        form.reset();
      }
      setNotice(role ? "Role permissions updated." : "Role created.");
      await load();
      if (role) setEditorDrawer(null);
      else setCreateOpen(false);
    } catch (requestError) {
      setError(messageOf(requestError, "Could not save this role."));
    } finally {
      setWorking(null);
    }
  };

  const removeRole = async (role: EditorRole) => {
    setWorking(role.id);
    setError(null);
    setNotice(null);
    try {
      await adminApi(`/api/v1/admin/roles/${role.id}`, { method: "DELETE" });
      setNotice("Role deleted.");
      await load();
      setEditorDrawer(null);
    } catch (requestError) {
      setError(messageOf(requestError, "Could not delete this role."));
    } finally {
      setWorking(null);
    }
  };

  const toggleRole = (userId: string, roleId: string) =>
    setSelectedRoles((current) => {
      const existing = current[userId] ?? [];
      return {
        ...current,
        [userId]: existing.includes(roleId)
          ? existing.filter((id) => id !== roleId)
          : [...existing, roleId],
      };
    });

  return (
    <Page
      eyebrow="Access control"
      title="Editors & roles"
      description="Assign existing user accounts to CMS roles and manage role permissions. The API enforces permissions for every privileged action."
      action={
        <button
          type="button"
          className="cmsPrimary cmsHeaderAction"
          disabled={loading}
          onClick={() => {
            setError(null);
            setNotice(null);
            setCreateOpen(true);
          }}
        >
          <Plus size={16} aria-hidden="true" />
          Create role
        </button>
      }
    >
      <Feedback error={error} notice={notice} />
      {loading ? (
        <p className="cmsMuted">Loading users and roles…</p>
      ) : (
        <div className="cmsStack">
          <section className="cmsCard">
            <div className="cmsCardHeader">
              <div>
                <p className="cmsEyebrow">Access assignments</p>
                <h2>{data.users.length} accounts</h2>
              </div>
            </div>
            {data.users.length === 0 ? (
              <p className="cmsMuted">No user accounts found.</p>
            ) : (
              <div className="cmsTableWrap">
                <table className="cmsTable">
                  <thead>
                    <tr>
                      <th>Editor</th>
                      <th>Account</th>
                      <th>Roles</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagination.items.map((user) => (
                      <tr key={user.id}>
                        <td>
                          <strong>
                            {user.profile?.displayName || user.email}
                          </strong>
                          <small>{user.email}</small>
                        </td>
                        <td>
                          <span className="cmsStatus" data-status={user.status}>
                            {user.status}
                          </span>
                        </td>
                        <td>
                          {user.roles
                            .map((item) => item.role.name)
                            .join(", ") || "No roles assigned"}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="cmsSecondary"
                            onClick={() =>
                              setEditorDrawer({ type: "user", user })
                            }
                          >
                            Manage roles
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <PaginationControls pagination={pagination} />
          </section>
          <section className="cmsCard">
            <div className="cmsCardHeader">
              <div>
                <p className="cmsEyebrow">Permission catalog</p>
                <h2>{data.roles.length} roles</h2>
              </div>
            </div>
            <div className="cmsGrid">
              {data.roles.map((role) => (
                <article className="cmsCard" key={role.id}>
                  <div className="cmsCardHeader">
                    <div>
                      <h3>{role.name}</h3>
                      <p className="cmsMuted">
                        {role.userCount} assigned · {role.description}
                      </p>
                    </div>
                    <span className="cmsStatus">
                      {role.permissions.length} permissions
                    </span>
                  </div>
                  <p className="cmsMuted">
                    {role.permissions
                      .map((permission) => permission.key)
                      .join(" · ") || "No permissions assigned"}
                  </p>
                  {role.name !== "ADMIN" && (
                    <button
                      type="button"
                      className="cmsSecondary"
                      onClick={() => setEditorDrawer({ type: "role", role })}
                    >
                      Edit role
                    </button>
                  )}
                </article>
              ))}
            </div>
          </section>
        </div>
      )}
      {createOpen && (
        <CmsDrawer
          eyebrow="New role"
          title="Create a role"
          onClose={() => setCreateOpen(false)}
        >
          <Feedback error={error} notice={notice} />
          <form className="cmsForm" onSubmit={(event) => void saveRole(event)}>
            <label className="cmsField">
              Role key
              <input
                name="name"
                required
                pattern="[A-Z][A-Z0-9_]+"
                placeholder="CONTENT_EDITOR"
              />
            </label>
            <label className="cmsField">
              Description
              <input name="description" />
            </label>
            <div className="cmsField full">
              <span>Permissions</span>
              <div className="cmsCheckRow">
                {data.permissions.map((permission) => (
                  <label className="cmsCheck" key={permission.key}>
                    <input
                      type="checkbox"
                      name="permissionKeys"
                      value={permission.key}
                    />
                    {permission.key}
                  </label>
                ))}
              </div>
            </div>
            <div className="cmsActions">
              <button
                type="button"
                className="cmsSecondary"
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </button>
              <button
                className="cmsPrimary"
                disabled={working === "new-role"}
              >
                {working === "new-role" ? "Creating…" : "Create role"}
              </button>
            </div>
          </form>
        </CmsDrawer>
      )}
      {editorDrawer && (
        <CmsDrawer
          eyebrow={
            editorDrawer.type === "user" ? "Editor access" : "Role permissions"
          }
          title={
            editorDrawer.type === "user"
              ? editorDrawer.user.profile?.displayName ||
                editorDrawer.user.email
              : editorDrawer.role.name
          }
          onClose={() => setEditorDrawer(null)}
        >
          <Feedback error={error} notice={notice} />
          {editorDrawer.type === "user" ? (
            <section className="cmsDrawerSection">
              <p className="cmsMuted">{editorDrawer.user.email}</p>
              <div className="cmsCheckRow">
                {data.roles.map((role) => (
                  <label className="cmsCheck" key={role.id}>
                    <input
                      type="checkbox"
                      checked={(
                        selectedRoles[editorDrawer.user.id] ?? []
                      ).includes(role.id)}
                      onChange={() => toggleRole(editorDrawer.user.id, role.id)}
                    />
                    {role.name}
                  </label>
                ))}
              </div>
              <div className="cmsActions" style={{ marginTop: 16 }}>
                <button
                  className="cmsPrimary"
                  disabled={working === editorDrawer.user.id}
                  onClick={() => void saveUserRoles(editorDrawer.user)}
                >
                  {working === editorDrawer.user.id ? "Saving…" : "Save roles"}
                </button>
              </div>
            </section>
          ) : (
            <section className="cmsDrawerSection">
              <form
                onSubmit={(event) => void saveRole(event, editorDrawer.role)}
              >
                <label className="cmsField full">
                  Description
                  <input
                    name="description"
                    defaultValue={editorDrawer.role.description ?? ""}
                  />
                </label>
                <div className="cmsCheckRow" style={{ margin: "12px 0" }}>
                  {data.permissions.map((permission) => (
                    <label className="cmsCheck" key={permission.key}>
                      <input
                        type="checkbox"
                        name="permissionKeys"
                        value={permission.key}
                        defaultChecked={editorDrawer.role.permissions.some(
                          (item) => item.key === permission.key,
                        )}
                      />
                      {permission.key}
                    </label>
                  ))}
                </div>
                <div className="cmsActions">
                  <button
                    className="cmsPrimary"
                    disabled={working === editorDrawer.role.id}
                  >
                    {working === editorDrawer.role.id ? "Saving…" : "Save role"}
                  </button>
                  {editorDrawer.role.userCount === 0 && (
                    <button
                      className="cmsDanger"
                      type="button"
                      disabled={working === editorDrawer.role.id}
                      onClick={() => void removeRole(editorDrawer.role)}
                    >
                      Delete role
                    </button>
                  )}
                </div>
              </form>
            </section>
          )}
        </CmsDrawer>
      )}
    </Page>
  );
}

type LearningPathRecord = {
  id: string;
  name: string;
  description: string;
  status: string;
  order: number;
  createdAt: string;
  modules: Array<{
    id: string;
    slug: string;
    order: number;
    title: string;
    description?: string | null;
  }>;
};

export function LearningPathsPage() {
  const [paths, setPaths] = useState<LearningPathRecord[]>([]);
  const [modules, setModules] = useState<ModuleResource[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [pathDrawer, setPathDrawer] = useState<{
    path: LearningPathRecord;
    mode: "view" | "edit" | "publish" | "archive" | "delete";
  } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [order, setOrder] = useState(0);
  const [status, setStatus] = useState("DRAFT");
  const [selectedModuleIds, setSelectedModuleIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const pagination = usePagination(paths);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [pathData, moduleData] = await Promise.all([
        adminApi<LearningPathRecord[]>("/api/v1/admin/learning-paths"),
        adminApi<ModuleResource[]>("/api/v1/admin/modules"),
      ]);
      setPaths(pathData);
      setModules(moduleData);
    } catch (requestError) {
      setError(messageOf(requestError, "Could not load learning paths."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const reset = () => {
    setEditingId(null);
    setCreateOpen(false);
    setPathDrawer(null);
    setName("");
    setDescription("");
    setOrder(0);
    setStatus("DRAFT");
    setSelectedModuleIds([]);
  };

  const edit = (path: LearningPathRecord) => {
    setCreateOpen(false);
    setError(null);
    setNotice(null);
    setPathDrawer({ path, mode: "edit" });
    setEditingId(path.id);
    setName(path.name);
    setDescription(path.description);
    setOrder(path.order);
    setStatus(path.status);
    setSelectedModuleIds(path.modules.map((module) => module.id));
  };

  const toggleModule = (id: string) => {
    setSelectedModuleIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    );
  };

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setWorking("save");
    setError(null);
    setNotice(null);
    try {
      await adminApi(
        editingId
          ? `/api/v1/admin/learning-paths/${editingId}`
          : "/api/v1/admin/learning-paths",
        {
          method: editingId ? "PATCH" : "POST",
          body: JSON.stringify({
            name,
            description,
            status,
            order,
            moduleIds: selectedModuleIds,
          }),
        },
      );
      setNotice(
        editingId ? "Learning path updated." : "Learning path created.",
      );
      reset();
      await load();
    } catch (requestError) {
      setError(messageOf(requestError, "Could not save this learning path."));
    } finally {
      setWorking(null);
    }
  };

  const setPathStatus = async (
    path: LearningPathRecord,
    nextStatus: string,
  ) => {
    setWorking(path.id);
    setError(null);
    setNotice(null);
    try {
      await adminApi(`/api/v1/admin/learning-paths/${path.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      setNotice(`“${path.name}” is now ${nextStatus.toLowerCase()}.`);
      await load();
      setPathDrawer(null);
    } catch (requestError) {
      setError(messageOf(requestError, "Could not update this learning path."));
    } finally {
      setWorking(null);
    }
  };

  const remove = async (path: LearningPathRecord) => {
    setWorking(path.id);
    setError(null);
    setNotice(null);
    try {
      await adminApi(`/api/v1/admin/learning-paths/${path.id}`, {
        method: "DELETE",
      });
      setNotice("Learning path deleted.");
      if (editingId === path.id) reset();
      await load();
      setPathDrawer(null);
    } catch (requestError) {
      setError(messageOf(requestError, "Could not delete this learning path."));
    } finally {
      setWorking(null);
    }
  };

  const pathForm = (
    <form className="cmsForm" onSubmit={(event) => void save(event)}>
      <label className="cmsField full">
        Name
        <input
          required
          minLength={2}
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Foundations of focus"
        />
      </label>
      <label className="cmsField full">
        Order
        <input
          type="number"
          min={0}
          value={order}
          onChange={(event) => setOrder(Number(event.target.value))}
        />
      </label>
      <label className="cmsField full">
        Status
        <select
          value={status}
          onChange={(event) => setStatus(event.target.value)}
        >
          <option value="DRAFT">Draft</option>
          <option value="PUBLISHED">Published</option>
          <option value="ARCHIVED">Archived</option>
        </select>
      </label>
      <label className="cmsField full">
        Description
        <textarea
          required
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="Who this path is for and what it covers."
        />
      </label>
      <div className="cmsField full">
        <span>Modules, in the order you add them</span>
        {selectedModuleIds.length > 0 && (
          <ol
            className="cmsMuted"
            style={{ margin: "8px 0 12px", paddingLeft: 20 }}
          >
            {selectedModuleIds.map((id) => {
              const module = modules.find((item) => item.id === id);
              return (
                <li key={id}>{module ? titleOf(module.translations) : id}</li>
              );
            })}
          </ol>
        )}
        <div className="cmsCheckRow">
          {modules.map((module) => (
            <label className="cmsCheck" key={module.id}>
              <input
                type="checkbox"
                checked={selectedModuleIds.includes(module.id)}
                onChange={() => toggleModule(module.id)}
              />
              {module.order}. {titleOf(module.translations)}
            </label>
          ))}
        </div>
      </div>
      <div className="cmsActions">
        <button className="cmsPrimary" disabled={working !== null}>
          {working === "save"
            ? "Saving…"
            : editingId
              ? "Save path"
              : "Create path"}
        </button>
      </div>
    </form>
  );

  return (
    <Page
      eyebrow="Learning design"
      title="Learning paths"
      description="Curate ordered journeys through existing modules. Paths are built from published modules and can be reused across programmes."
      action={
        <button
          type="button"
          className="cmsPrimary cmsHeaderAction"
          onClick={() => {
            setError(null);
            setNotice(null);
            reset();
            setCreateOpen(true);
          }}
        >
          <Plus size={16} aria-hidden="true" />
          Create learning path
        </button>
      }
    >
      <Feedback error={error} notice={notice} />
      <div className="cmsStack">
        <section className="cmsCard">
          <div className="cmsCardHeader">
            <div>
              <p className="cmsEyebrow">Catalogue</p>
              <h2>{paths.length} learning paths</h2>
            </div>
            <button className="cmsSecondary" onClick={() => void load()}>
              Refresh
            </button>
          </div>
          {loading ? (
            <p className="cmsMuted">Loading learning paths…</p>
          ) : paths.length === 0 ? (
            <p className="cmsMuted">No learning paths are configured yet.</p>
          ) : (
            <div className="cmsTableWrap">
              <table className="cmsTable">
                <thead>
                  <tr>
                    <th>Path</th>
                    <th>Modules</th>
                    <th>Order</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pagination.items.map((path) => (
                    <tr key={path.id}>
                      <td>
                        <strong>{path.name}</strong>
                        <small>{path.description}</small>
                      </td>
                      <td>{path.modules.length}</td>
                      <td>{path.order}</td>
                      <td>
                        <span className="cmsStatus" data-status={path.status}>
                          {path.status}
                        </span>
                      </td>
                      <td>
                        <div className="cmsRowActions">
                          <button
                            type="button"
                            className="cmsIconButton"
                            title="View learning path"
                            aria-label={`View ${path.name}`}
                            onClick={() =>
                              setPathDrawer({ path, mode: "view" })
                            }
                          >
                            <Eye size={17} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="cmsIconButton"
                            title="Edit learning path"
                            aria-label={`Edit ${path.name}`}
                            onClick={() => edit(path)}
                          >
                            <Pencil size={16} aria-hidden="true" />
                          </button>
                          {path.status !== "PUBLISHED" ? (
                            <button
                              type="button"
                              className="cmsIconButton"
                              title="Publish learning path"
                              aria-label={`Publish ${path.name}`}
                              onClick={() =>
                                setPathDrawer({ path, mode: "publish" })
                              }
                            >
                              <Send size={16} aria-hidden="true" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="cmsIconButton"
                              title="Archive learning path"
                              aria-label={`Archive ${path.name}`}
                              onClick={() =>
                                setPathDrawer({ path, mode: "archive" })
                              }
                            >
                              <Archive size={16} aria-hidden="true" />
                            </button>
                          )}
                          <button
                            type="button"
                            className="cmsIconButton"
                            title="Delete learning path"
                            aria-label={`Delete ${path.name}`}
                            onClick={() =>
                              setPathDrawer({ path, mode: "delete" })
                            }
                          >
                            <Trash2 size={16} aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <PaginationControls pagination={pagination} />
        </section>
      </div>
      {createOpen && (
        <CmsDrawer
          eyebrow="New learning path"
          title="Create learning path"
          onClose={reset}
        >
          <Feedback error={error} notice={notice} />
          {pathForm}
        </CmsDrawer>
      )}
      {pathDrawer?.mode === "view" && (
        <CmsDrawer
          eyebrow="Learning path"
          title={pathDrawer.path.name}
          onClose={() => setPathDrawer(null)}
        >
          <div className="cmsDrawerMeta">
            <div>
              <span>Status</span>
              <strong>{pathDrawer.path.status}</strong>
            </div>
            <div>
              <span>Order</span>
              <strong>{pathDrawer.path.order}</strong>
            </div>
            <div>
              <span>Modules</span>
              <strong>{pathDrawer.path.modules.length}</strong>
            </div>
            <div>
              <span>Created</span>
              <strong>
                {new Date(pathDrawer.path.createdAt).toLocaleDateString()}
              </strong>
            </div>
          </div>
          <section className="cmsDrawerSection">
            <p className="cmsDrawerText">{pathDrawer.path.description}</p>
            <h3 style={{ marginTop: 16 }}>Modules</h3>
            <ol>
              {pathDrawer.path.modules.map((module) => (
                <li key={module.id}>
                  {module.order}. {module.title}
                </li>
              ))}
            </ol>
          </section>
        </CmsDrawer>
      )}
      {pathDrawer?.mode === "edit" && (
        <CmsDrawer
          eyebrow="Edit learning path"
          title={pathDrawer.path.name}
          onClose={reset}
        >
          <Feedback error={error} notice={notice} />
          {pathForm}
        </CmsDrawer>
      )}
      {pathDrawer &&
        ["publish", "archive", "delete"].includes(pathDrawer.mode) && (
          <CmsDrawer
            eyebrow="Learning path action"
            title={pathDrawer.path.name}
            onClose={() => setPathDrawer(null)}
          >
            <Feedback error={error} notice={notice} />
            <section className="cmsDrawerSection">
              <p className="cmsDrawerText">
                {pathDrawer.mode === "publish" &&
                  "Publish this learning path for learners?"}
                {pathDrawer.mode === "archive" &&
                  "Archive this learning path? It will no longer be offered to learners."}
                {pathDrawer.mode === "delete" &&
                  "Delete this learning path? This cannot be undone."}
              </p>
              <div className="cmsActions" style={{ marginTop: 16 }}>
                <button
                  className="cmsSecondary"
                  type="button"
                  onClick={() => setPathDrawer(null)}
                >
                  Cancel
                </button>
                <button
                  className={
                    pathDrawer.mode === "delete" ? "cmsDanger" : "cmsPrimary"
                  }
                  type="button"
                  disabled={working === pathDrawer.path.id}
                  onClick={() => {
                    if (pathDrawer.mode === "delete")
                      void remove(pathDrawer.path);
                    else
                      void setPathStatus(
                        pathDrawer.path,
                        pathDrawer.mode === "publish"
                          ? "PUBLISHED"
                          : "ARCHIVED",
                      );
                  }}
                >
                  {working === pathDrawer.path.id
                    ? "Saving…"
                    : pathDrawer.mode === "delete"
                      ? "Delete path"
                      : pathDrawer.mode === "publish"
                        ? "Publish path"
                        : "Archive path"}
                </button>
              </div>
            </section>
          </CmsDrawer>
        )}
    </Page>
  );
}

type AnalyticsData = {
  totals: {
    users: number;
    activeLearners: number;
    enrollments: number;
    lessonCompletions: number;
    assessmentAttempts: number;
    quizAttempts: number;
    focusSessions: number;
    reflections: number;
    habits: number;
    modules: number;
    lessons: number;
  };
  translationCompleteness: {
    modules: Array<{
      id: string;
      slug: string;
      order: number;
      title: string;
      lessons: number;
      am: boolean;
      en: boolean;
      complete: boolean;
    }>;
    completeModules: number;
    completeLessons: number;
    totalLessons: number;
  };
  weeklyActivity: Array<{
    date: string;
    lessons: number;
    quizzes: number;
    assessments: number;
    focusSessions: number;
    total: number;
  }>;
  recentAudit: Array<{
    id: string;
    action: string;
    resourceType: string | null;
    resourceId: string | null;
    actor: string;
    createdAt: string;
  }>;
};

export function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const translationPagination = usePagination(
    data?.translationCompleteness.modules ?? [],
  );
  const auditPagination = usePagination(data?.recentAudit ?? []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await adminApi<AnalyticsData>("/api/v1/admin/analytics"));
    } catch (requestError) {
      setError(messageOf(requestError, "Could not load analytics."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const peak = data
    ? Math.max(1, ...data.weeklyActivity.map((day) => day.total))
    : 1;

  return (
    <Page
      eyebrow="Insight"
      title="Analytics"
      description="See how learners are engaging with the platform and track progress toward bilingual coverage."
    >
      {error && (
        <p className="cmsError" role="alert">
          {error}
        </p>
      )}
      <div className="cmsActions" style={{ marginBottom: 18 }}>
        <button
          className="cmsSecondary"
          onClick={() => void load()}
          disabled={loading}
        >
          {loading ? "Refreshing…" : "Refresh"}
        </button>
      </div>
      {loading && !data ? (
        <p className="cmsMuted">Loading analytics…</p>
      ) : (
        data && (
          <div className="cmsStack">
            <section className="cmsMetricGrid">
              {[
                [
                  "Learners",
                  data.totals.users,
                  `${data.totals.activeLearners} active`,
                ],
                [
                  "Completions",
                  data.totals.lessonCompletions,
                  `${data.totals.modules} modules · ${data.totals.lessons} lessons`,
                ],
                [
                  "Knowledge checks",
                  data.totals.quizAttempts,
                  `${data.totals.assessmentAttempts} reflections`,
                ],
                [
                  "Practice",
                  data.totals.focusSessions,
                  `${data.totals.habits} active habits`,
                ],
                ["Reflections", data.totals.reflections, "Private to learners"],
                ["Enrollments", data.totals.enrollments, "All time"],
              ].map(([label, value, detail]) => (
                <article className="cmsMetric" key={String(label)}>
                  <p className="cmsEyebrow">{label}</p>
                  <strong>{value}</strong>
                  <small>{detail}</small>
                </article>
              ))}
            </section>

            <section className="cmsCard">
              <div className="cmsCardHeader">
                <div>
                  <p className="cmsEyebrow">Last 14 days</p>
                  <h2>Learning activity</h2>
                </div>
              </div>
              <div
                className="cmsBarChart"
                role="img"
                aria-label="Activity over the last 14 days"
              >
                {data.weeklyActivity.map((day) => (
                  <div
                    className="cmsBarColumn"
                    key={day.date}
                    title={`${day.date}: ${day.total} activities`}
                  >
                    <div className="cmsBarTrack">
                      <div
                        className="cmsBarFill"
                        style={{
                          height: `${Math.round((day.total / peak) * 100)}%`,
                        }}
                      />
                    </div>
                    <small>{day.date.slice(5)}</small>
                  </div>
                ))}
              </div>
              <p className="cmsMuted">
                {data.weeklyActivity.reduce(
                  (total, day) => total + day.lessons,
                  0,
                )}{" "}
                lessons completed,{" "}
                {data.weeklyActivity.reduce(
                  (total, day) => total + day.quizzes,
                  0,
                )}{" "}
                knowledge checks,{" "}
                {data.weeklyActivity.reduce(
                  (total, day) => total + day.focusSessions,
                  0,
                )}{" "}
                focus sessions in this window.
              </p>
            </section>

            <section className="cmsCard">
              <div className="cmsCardHeader">
                <div>
                  <p className="cmsEyebrow">Bilingual coverage</p>
                  <h2>
                    {data.translationCompleteness.completeModules} of{" "}
                    {data.translationCompleteness.modules.length} modules fully
                    translated
                  </h2>
                </div>
              </div>
              <p className="cmsMuted">
                {data.translationCompleteness.completeLessons} of{" "}
                {data.translationCompleteness.totalLessons} lessons have both
                Amharic and English content.
              </p>
              <div className="cmsTableWrap">
                <table className="cmsTable">
                  <thead>
                    <tr>
                      <th>Module</th>
                      <th>Lessons</th>
                      <th>Amharic</th>
                      <th>English</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {translationPagination.items.map((module) => (
                      <tr key={module.id}>
                        <td>
                          <strong>{module.title}</strong>
                          <small>{module.slug}</small>
                        </td>
                        <td>{module.lessons}</td>
                        <td>{module.am ? "Yes" : "Missing"}</td>
                        <td>{module.en ? "Yes" : "Missing"}</td>
                        <td>
                          <span
                            className="cmsStatus"
                            data-status={
                              module.complete ? "PUBLISHED" : "DRAFT"
                            }
                          >
                            {module.complete ? "Complete" : "Incomplete"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <PaginationControls pagination={translationPagination} />
            </section>

            <section className="cmsCard">
              <div className="cmsCardHeader">
                <div>
                  <p className="cmsEyebrow">Audit trail</p>
                  <h2>Recent editorial actions</h2>
                </div>
              </div>
              {data.recentAudit.length === 0 ? (
                <p className="cmsMuted">No audit entries yet.</p>
              ) : (
                <ul className="cmsAuditList">
                  {auditPagination.items.map((entry) => (
                    <li key={entry.id}>
                      <strong>{entry.action.replaceAll("_", " ")}</strong>
                      <span>
                        {entry.actor} · {entry.resourceType ?? "resource"}
                      </span>
                      <small>
                        {new Date(entry.createdAt).toLocaleString()}
                      </small>
                    </li>
                  ))}
                </ul>
              )}
              <PaginationControls pagination={auditPagination} />
            </section>
          </div>
        )
      )}
    </Page>
  );
}

type SelfReflectionRow = {
  id: string;
  status: string;
  startedAt: string;
  completedAt: string | null;
  assessmentVersion: number;
  user: { id: string; email: string; displayName: string | null };
  assessment: { id: string; title: string; assessmentType: string };
  result: {
    inattentionScore: number;
    hyperactivityScore: number;
    emotionalRegulationScore: number;
    recommendationSummary: string;
    calculatedAt: string;
  } | null;
  responseCount: number;
};
type SelfReflectionDetail = {
  id: string;
  status: string;
  startedAt: string;
  completedAt: string | null;
  assessmentVersion: number;
  user: {
    id: string;
    email: string;
    displayName: string | null;
    preferredLanguage: string;
  };
  assessment: { id: string; title: string; assessmentType: string };
  result: SelfReflectionRow["result"];
  answers: Array<{
    questionId: string;
    section: string;
    question: string;
    answer: string;
    score: number | null;
  }>;
};

export function SelfReflectionsPage() {
  const [rows, setRows] = useState<SelfReflectionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<SelfReflectionDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const pagination = usePagination(rows);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(
        await adminApi<SelfReflectionRow[]>("/api/v1/admin/self-reflections"),
      );
    } catch (requestError) {
      setError(messageOf(requestError, "Could not load self-reflections."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openDetail = async (row: SelfReflectionRow) => {
    setSelected(null);
    setDetailError(null);
    setDetailLoading(true);
    try {
      setSelected(
        await adminApi<SelfReflectionDetail>(
          `/api/v1/admin/self-reflections/${row.id}`,
        ),
      );
    } catch (requestError) {
      setDetailError(
        messageOf(requestError, "Could not load this self-reflection."),
      );
    } finally {
      setDetailLoading(false);
    }
  };

  return (
    <Page
      eyebrow="Learner insights"
      title="Self-reflections"
      description="Completed learner self-reflection assessments, their scores, and answers."
      action={
        <button
          type="button"
          className="cmsSecondary cmsHeaderAction"
          disabled={loading}
          onClick={() => void load()}
        >
          Refresh
        </button>
      }
    >
      <Feedback error={error} notice={null} />
      {loading ? (
        <p className="cmsMuted">Loading self-reflections…</p>
      ) : rows.length === 0 ? (
        <p className="cmsMuted">No self-reflections found yet.</p>
      ) : (
        <div className="cmsStack">
          <section className="cmsCard">
            <div className="cmsCardHeader">
              <div>
                <p className="cmsEyebrow">Attempts</p>
                <h2>{rows.length} self-reflections</h2>
              </div>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Assessment</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Completed</TableHead>
                  <TableHead>Scores</TableHead>
                  <TableHead>Answers</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pagination.items.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>
                      <strong>{row.user.displayName || row.user.email}</strong>
                      <div className="cmsMuted">{row.user.email}</div>
                    </TableCell>
                    <TableCell>
                      {row.assessment.title}
                      <div className="cmsMuted">v{row.assessmentVersion}</div>
                    </TableCell>
                    <TableCell>
                      <span className="cmsStatus" data-status={row.status}>
                        {row.status}
                      </span>
                    </TableCell>
                    <TableCell>
                      {row.completedAt
                        ? new Date(row.completedAt).toLocaleString()
                        : "—"}
                    </TableCell>
                    <TableCell>
                      {row.result
                        ? `${row.result.inattentionScore} / ${row.result.hyperactivityScore} / ${row.result.emotionalRegulationScore}`
                        : "—"}
                    </TableCell>
                    <TableCell>{row.responseCount}</TableCell>
                    <TableCell>
                      <div className="cmsRowActions">
                        <button
                          type="button"
                          className="cmsIconButton"
                          title="View self-reflection"
                          aria-label={`View self-reflection for ${row.user.email}`}
                          onClick={() => void openDetail(row)}
                        >
                          <Eye size={17} aria-hidden="true" />
                        </button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <PaginationControls pagination={pagination} />
          </section>
        </div>
      )}
      {(detailLoading || selected || detailError) && (
        <CmsDrawer
          eyebrow="Self-reflection"
          title={selected ? selected.user.email : "Loading self-reflection"}
          onClose={() => {
            setSelected(null);
            setDetailError(null);
          }}
        >
          {detailLoading ? (
            <p className="cmsMuted">Loading self-reflection…</p>
          ) : detailError ? (
            <p className="cmsError" role="alert">
              {detailError}
            </p>
          ) : selected ? (
            <div className="cmsStack">
              <section className="cmsCard">
                <div className="cmsDrawerMeta">
                  <div>
                    <span>User</span>
                    <strong>
                      {selected.user.displayName || selected.user.email}
                    </strong>
                  </div>
                  <div>
                    <span>Email</span>
                    <strong>{selected.user.email}</strong>
                  </div>
                  <div>
                    <span>Assessment</span>
                    <strong>
                      {selected.assessment.title} · v{selected.assessmentVersion}
                    </strong>
                  </div>
                  <div>
                    <span>Status</span>
                    <strong>{selected.status}</strong>
                  </div>
                  <div>
                    <span>Started</span>
                    <strong>{new Date(selected.startedAt).toLocaleString()}</strong>
                  </div>
                  <div>
                    <span>Completed</span>
                    <strong>
                      {selected.completedAt
                        ? new Date(selected.completedAt).toLocaleString()
                        : "—"}
                    </strong>
                  </div>
                </div>
              </section>
              {selected.result && (
                <section className="cmsCard">
                  <div className="cmsCardHeader">
                    <div>
                      <p className="cmsEyebrow">Results</p>
                      <h2>Scores</h2>
                    </div>
                  </div>
                  <div className="cmsDrawerMeta">
                    <div>
                      <span>Inattention</span>
                      <strong>{selected.result.inattentionScore}</strong>
                    </div>
                    <div>
                      <span>Hyperactivity</span>
                      <strong>{selected.result.hyperactivityScore}</strong>
                    </div>
                    <div>
                      <span>Emotional regulation</span>
                      <strong>{selected.result.emotionalRegulationScore}</strong>
                    </div>
                    <div>
                      <span>Calculated</span>
                      <strong>
                        {new Date(selected.result.calculatedAt).toLocaleString()}
                      </strong>
                    </div>
                  </div>
                  <p className="cmsDrawerText">
                    {selected.result.recommendationSummary}
                  </p>
                </section>
              )}
              <section className="cmsCard">
                <div className="cmsCardHeader">
                  <div>
                    <p className="cmsEyebrow">Answers</p>
                    <h2>{selected.answers.length} answered questions</h2>
                  </div>
                </div>
                <ul className="cmsAuditList">
                  {selected.answers.map((answer) => (
                    <li key={answer.questionId}>
                      <strong>{answer.question}</strong>
                      <span>{answer.answer}</span>
                      <small>
                        {answer.section}
                        {answer.score !== null ? ` · score ${answer.score}` : ""}
                      </small>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          ) : null}
        </CmsDrawer>
      )}
    </Page>
  );
}
