const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
const ACCESS_TOKEN_KEY = "tikuret.admin.accessToken";
const REFRESH_TOKEN_KEY = "tikuret.admin.refreshToken";

export class AdminApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "AdminApiError";
  }
}

function saveTokens(accessToken: string, refreshToken: string) {
  sessionStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  sessionStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
}

/** Read session tokens passed from the learner web app in the URL hash, then remove them. */
export function adoptHandoffTokens() {
  if (typeof window === "undefined") return;
  const hash = window.location.hash.replace(/^#/, "");
  if (!hash) return;
  const params = new URLSearchParams(hash);
  const accessToken = params.get("accessToken");
  const refreshToken = params.get("refreshToken");
  if (accessToken && refreshToken) saveTokens(accessToken, refreshToken);
  const clean = `${window.location.pathname}${window.location.search}`;
  window.history.replaceState(null, "", clean);
}

export function clearAdminSession() {
  sessionStorage.removeItem(ACCESS_TOKEN_KEY);
  sessionStorage.removeItem(REFRESH_TOKEN_KEY);
}

export async function adminLogin(email: string, password: string) {
  const response = await fetch(`${API_URL}/api/v1/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const result: unknown = await response.json().catch(() => null);
  if (!response.ok) throw new AdminApiError(errorMessage(result, "Sign in failed."), response.status);
  if (
    typeof result !== "object" || result === null
    || !("accessToken" in result) || typeof result.accessToken !== "string"
    || !("refreshToken" in result) || typeof result.refreshToken !== "string"
  ) throw new AdminApiError("The server returned an invalid session response.", 502);
  saveTokens(result.accessToken, result.refreshToken);
}

function errorMessage(result: unknown, fallback: string) {
  return typeof result === "object" && result !== null && "message" in result
    ? String(result.message)
    : fallback;
}

async function request(path: string, init: RequestInit, token: string) {
  const headers = new Headers(init.headers);
  headers.set("accept", "application/json");
  headers.set("authorization", `Bearer ${token}`);
  if (init.body) headers.set("content-type", "application/json");
  return fetch(`${API_URL}${path}`, { ...init, headers });
}

export async function adminApi<T>(path: string, init: RequestInit = {}): Promise<T> {
  const accessToken = sessionStorage.getItem(ACCESS_TOKEN_KEY);
  if (!accessToken) throw new AdminApiError("Sign in to continue.", 401);
  let response = await request(path, init, accessToken);
  if (response.status === 401) {
    const refreshToken = sessionStorage.getItem(REFRESH_TOKEN_KEY);
    if (refreshToken) {
      const refreshResponse = await fetch(`${API_URL}/api/v1/auth/refresh`, {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ refreshToken }),
      });
      const renewed: unknown = await refreshResponse.json().catch(() => null);
      if (refreshResponse.ok && typeof renewed === "object" && renewed !== null
        && "accessToken" in renewed && typeof renewed.accessToken === "string"
        && "refreshToken" in renewed && typeof renewed.refreshToken === "string") {
        saveTokens(renewed.accessToken, renewed.refreshToken);
        response = await request(path, init, renewed.accessToken);
      } else {
        clearAdminSession();
      }
    } else {
      clearAdminSession();
    }
  }
  const result: unknown = await response.json().catch(() => null);
  if (!response.ok) throw new AdminApiError(errorMessage(result, `Request failed (${response.status}).`), response.status);
  return result as T;
}
