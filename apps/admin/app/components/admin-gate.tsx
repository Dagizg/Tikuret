"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { AdminApiError, adminApi, adminLogin, clearAdminSession } from "../../lib/api";

export function AdminGate({ children }: { children: React.ReactNode }) {
  const [authenticated, setAuthenticated] = useState(false);
  const [checking, setChecking] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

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

  useEffect(() => { void validate(); }, []);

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
          <img src="/tikuret-logo.svg" alt="" width="58" height="58" />
          <p className="eyebrow">Tikuret CMS</p>
          <h1>Administrator sign in</h1>
          <label>Email<input autoComplete="username" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
          <label>Password<input autoComplete="current-password" type="password" required value={password} onChange={(event) => setPassword(event.target.value)} /></label>
          {error && <p className="authError" role="alert">{error}</p>}
          <button className="primary" type="submit" disabled={submitting}>{submitting ? "Signing in…" : "Sign in"}</button>
        </form>
        <style>{`
          .authShell{min-height:100vh;display:grid;place-items:center;padding:24px}.authCard{width:min(420px,100%);display:grid;gap:14px;background:white;border:1px solid #e8e4d8;border-radius:20px;padding:28px}.authCard h1{margin:0}.authCard label{display:grid;gap:6px;font-weight:700}.authCard input{height:44px;border:1px solid #dedccf;border-radius:10px;padding:0 12px}.authError{color:#9d4638;margin:0}.eyebrow{color:#9d4638;font-weight:700;margin:0}.primary{border:0;border-radius:12px;background:#173d32;color:white;padding:12px 16px;font-weight:700;cursor:pointer}.primary:disabled{opacity:.6}
        `}</style>
      </main>
    );
  }

  return (
    <>
      <header className="adminNav">
        <Link href="/" className="adminBrand"><img src="/tikuret-logo.svg" alt="" width="34" height="34" />Tikuret CMS</Link>
        <nav><Link href="/">Dashboard</Link><Link href="/courses">Courses</Link></nav>
        <button type="button" onClick={() => { clearAdminSession(); setAuthenticated(false); }}>Sign out</button>
      </header>
      {children}
      <style>{`
        .adminNav{height:64px;background:#173d32;color:white;display:flex;align-items:center;gap:24px;padding:0 28px}.adminBrand{display:flex;align-items:center;gap:10px;color:white;text-decoration:none;font-weight:800}.adminNav nav{display:flex;gap:18px;flex:1}.adminNav nav a{color:#dfe9e4;text-decoration:none}.adminNav button{border:1px solid #ffffff66;background:transparent;color:white;padding:8px 12px;border-radius:10px;cursor:pointer}
        @media(max-width:600px){.adminNav{padding:0 14px;gap:12px}.adminNav nav{gap:10px}.adminNav nav a{font-size:13px}}
      `}</style>
    </>
  );
}
