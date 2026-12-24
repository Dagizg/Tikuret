"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BookOpen,
  BarChart3,
  ClipboardCheck,
  FileClock,
  Files,
  Languages,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Shield,
  Tags,
  Users,
  Workflow,
  X,
  type LucideIcon,
} from "lucide-react";
import { FormEvent, useEffect, useState } from "react";
import { AdminApiError, adoptHandoffTokens, adminApi, adminLogin, clearAdminSession } from "../../lib/api";

const ADMIN_BASE_PATH = process.env.NEXT_PUBLIC_ADMIN_BASE_PATH?.trim() || "/admin";

const navigationGroups: Array<{
  label: string;
  items: Array<{ label: string; href: string; icon: LucideIcon }>;
}> = [
  {
    label: "Workspace",
    items: [
      { label: "Dashboard", href: "/", icon: LayoutDashboard },
      { label: "Analytics", href: "/analytics", icon: BarChart3 },
    ],
  },
  {
    label: "Learning",
    items: [
      { label: "Courses", href: "/courses", icon: BookOpen },
      { label: "Topics", href: "/topics", icon: Tags },
      { label: "Modules", href: "/modules", icon: Files },
      { label: "Curriculum builder", href: "/curriculum-builder", icon: Workflow },
      { label: "Lessons", href: "/lessons", icon: Activity },
      { label: "Quizzes", href: "/quizzes", icon: ClipboardCheck },
      { label: "Assessments", href: "/assessments", icon: ClipboardCheck },
      { label: "Learning paths", href: "/learning-paths", icon: BookOpen },
      { label: "Translations", href: "/translations", icon: Languages },
    ],
  },
  {
    label: "Management",
    items: [
      { label: "Users", href: "/users", icon: Users },
      { label: "Self-reflections", href: "/self-reflections", icon: ClipboardCheck },
      { label: "Media library", href: "/media", icon: Files },
      { label: "Editors & roles", href: "/editors", icon: Shield },
      { label: "Revision history", href: "/revisions", icon: FileClock },
    ],
  },
];

export function AdminGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const activePath = pathname.replace(/^\/admin(?=\/|$)/, "") || "/";
  const [authenticated, setAuthenticated] = useState(false);
  const [checking, setChecking] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const validate = async () => {
    try {
      await adminApi("/api/v1/admin/dashboard");
      setAuthenticated(true);
      setError(null);
    } catch (requestError) {
      setAuthenticated(false);
      if (requestError instanceof AdminApiError && requestError.status === 403) {
        setError("This account does not have CMS permissions.");
      } else if (requestError instanceof AdminApiError && requestError.status !== 401) {
        setError(requestError.message);
      }
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    adoptHandoffTokens();
    void validate();
  }, []);
  useEffect(() => { setMobileOpen(false); }, [pathname]);

  useEffect(() => {
    setCollapsed(window.localStorage.getItem("tikuret-cms-sidebar") === "collapsed");
  }, []);

  const toggleCollapsed = () => {
    const next = !collapsed;
    window.localStorage.setItem("tikuret-cms-sidebar", next ? "collapsed" : "expanded");
    setCollapsed(next);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await adminLogin(email.trim().toLowerCase(), password);
      await validate();
    } catch (requestError) {
      clearAdminSession();
      setError(requestError instanceof Error ? requestError.message : "Sign in failed.");
    } finally {
      setSubmitting(false);
    }
  };

  if (checking) return <main className="authShell"><p>Checking CMS access…</p></main>;
  if (!authenticated) {
    return (
      <main className="authShell">
        <form className="authCard" onSubmit={(event) => void submit(event)}>
          <img src={`${ADMIN_BASE_PATH}/tikuret-logo.svg`} alt="" width="58" height="58" />
          <p className="eyebrow">Tikuret CMS</p>
          <h1>Administrator sign in</h1>
          <label>Email<input autoComplete="username" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
          <label>Password<input autoComplete="current-password" type="password" required value={password} onChange={(event) => setPassword(event.target.value)} /></label>
          {error && <p className="authError" role="alert">{error}</p>}
          <button className="primary" type="submit" disabled={submitting}>{submitting ? "Signing in…" : "Sign in"}</button>
        </form>
        <style>{`
          .authShell{min-height:100vh;display:grid;place-items:center;padding:24px}.authCard{width:min(420px,100%);display:grid;gap:14px;background:white;border:1px solid #d9d9e2;border-radius:20px;padding:28px}.authCard h1{margin:0}.authCard label{display:grid;gap:6px;font-weight:700}.authCard input{height:44px;border:1px solid #dedccf;border-radius:10px;padding:0 12px}.authError{color:#287bba;margin:0}.eyebrow{color:#287bba;font-weight:700;margin:0}.primary{border:0;border-radius:12px;background:#004250;color:white;padding:12px 16px;font-weight:700;cursor:pointer}.primary:disabled{opacity:.6}
        `}</style>
      </main>
    );
  }

  const activePage = navigationGroups.flatMap((group) => group.items).find((item) => item.href === activePath);

  return (
    <div className={`adminShell${collapsed ? " sidebarCollapsed" : ""}`}>
      {mobileOpen && <button className="sidebarBackdrop" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />}
      <aside className={`adminSidebar${mobileOpen ? " mobileOpen" : ""}`} aria-label="CMS sidebar">
        <div className="sidebarHeader">
          <Link href="/" className="adminBrand" aria-label="Tikuret CMS home">
            <img src={`${ADMIN_BASE_PATH}/tikuret-logo.svg`} alt="" width="34" height="34" />
            <span>Tikuret CMS</span>
          </Link>
          <button className="sidebarIconButton desktopSidebarToggle" type="button" onClick={toggleCollapsed} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} title={collapsed ? "Expand sidebar" : "Collapse sidebar"}>
            {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
          </button>
          <button className="sidebarIconButton mobileSidebarClose" type="button" onClick={() => setMobileOpen(false)} aria-label="Close navigation">
            <X size={18} />
          </button>
        </div>
        <nav className="sidebarNavigation" aria-label="CMS navigation">
          {navigationGroups.map((group) => (
            <div className="sidebarGroup" key={group.label}>
              <p className="sidebarGroupLabel">{group.label}</p>
              {group.items.map(({ label, href, icon: Icon }) => {
                const active = activePath === href;
                return (
                  <Link
                    className={`sidebarLink${active ? " active" : ""}`}
                    href={href}
                    key={href}
                    title={collapsed ? label : undefined}
                    aria-label={label}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setMobileOpen(false)}
                  >
                    <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
                    <span>{label}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="sidebarFooter">
          <button className="sidebarLink signOutButton" type="button" aria-label="Sign out" title={collapsed ? "Sign out" : undefined} onClick={() => { clearAdminSession(); setAuthenticated(false); window.location.href = "https://www.tikuret.com"; }}>
            <LogOut size={18} strokeWidth={1.8} aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>
      <div className="adminMain">
        <header className="adminTopbar">
          <button className="sidebarIconButton mobileSidebarOpen" type="button" onClick={() => setMobileOpen(true)} aria-label="Open navigation" aria-expanded={mobileOpen}>
            <Menu size={19} />
          </button>
          <div className="adminBreadcrumb"><span>CMS</span><span aria-hidden="true">/</span><strong>{activePage?.label ?? "Dashboard"}</strong></div>
        </header>
        {children}
      </div>
    </div>
  );
}
