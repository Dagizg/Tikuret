import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import * as SQLite from "expo-sqlite";
import { Platform } from "react-native";
import type { LessonStage } from "@tikuret/contracts";

const DEFAULT_API_URL = Platform.OS === "android" ? "http://10.0.2.2:4000" : "http://localhost:4000";
const API_URL = process.env.EXPO_PUBLIC_API_URL ?? DEFAULT_API_URL;
const ACCESS_TOKEN_KEY = "tikuret.accessToken";
const REFRESH_TOKEN_KEY = "tikuret.refreshToken";
const API_CACHE_PREFIX = "tikuret.apiCache:";

function browserSessionStorage() {
  if (typeof window === "undefined") {
    throw new Error("Browser session storage is unavailable.");
  }
  return window.sessionStorage;
}

function getStoredValue(key: string) {
  return Platform.OS === "web"
    ? Promise.resolve(browserSessionStorage().getItem(key))
    : SecureStore.getItemAsync(key);
}

function setStoredValue(key: string, value: string) {
  if (Platform.OS === "web") {
    browserSessionStorage().setItem(key, value);
    return Promise.resolve();
  }
  return SecureStore.setItemAsync(key, value);
}

function deleteStoredValue(key: string) {
  if (Platform.OS === "web") {
    browserSessionStorage().removeItem(key);
    return Promise.resolve();
  }
  return SecureStore.deleteItemAsync(key);
}

let databasePromise: Promise<SQLite.SQLiteDatabase> | undefined;
let sessionEpoch = 0;
let offline = false;
const offlineListeners = new Set<(value: boolean) => void>();
const sessionEndedListeners = new Set<() => void>();

export function subscribeSessionEnded(listener: () => void) {
  sessionEndedListeners.add(listener);
  return () => {
    sessionEndedListeners.delete(listener);
  };
}

function setOffline(value: boolean) {
  if (offline === value) return;
  offline = value;
  for (const listener of offlineListeners) listener(value);
}

export function subscribeOffline(listener: (value: boolean) => void) {
  offlineListeners.add(listener);
  return () => {
    offlineListeners.delete(listener);
  };
}

export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly code: string) {
    super(message);
    this.name = "ApiError";
  }
}

async function database() {
  databasePromise ??= SQLite.openDatabaseAsync("tikuret.db");
  const db = await databasePromise;
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS api_cache (
      cache_key TEXT PRIMARY KEY NOT NULL,
      json_data TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sync_outbox (
      operation_id TEXT PRIMARY KEY NOT NULL,
      entity_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'PENDING'
    );
  `);
  const columns = await db.getAllAsync<{ name: string }>("PRAGMA table_info(sync_outbox)");
  const existing = new Set(columns.map((column) => column.name));
  const additions: Array<[string, string]> = [
    ["entity_type", "TEXT NOT NULL DEFAULT 'lesson_progress'"],
    ["operation_type", "TEXT NOT NULL DEFAULT 'complete'"],
    ["payload_json", "TEXT NOT NULL DEFAULT '{}'"],
    ["attempts", "INTEGER NOT NULL DEFAULT 0"],
    ["last_error", "TEXT"],
  ];
  for (const [name, definition] of additions) {
    if (!existing.has(name)) {
      await db.execAsync(`ALTER TABLE sync_outbox ADD COLUMN ${name} ${definition}`);
    }
  }
  return db;
}

async function saveCache(key: string, data: unknown) {
  if (Platform.OS === "web") {
    browserSessionStorage().setItem(`${API_CACHE_PREFIX}${key}`, JSON.stringify(data));
    return;
  }
  const db = await database();
  await db.runAsync(
    "INSERT OR REPLACE INTO api_cache (cache_key, json_data, updated_at) VALUES (?, ?, ?)",
    key,
    JSON.stringify(data),
    new Date().toISOString(),
  );
}

async function readCache<T>(key: string): Promise<T | null> {
  if (Platform.OS === "web") {
    const data = browserSessionStorage().getItem(`${API_CACHE_PREFIX}${key}`);
    return data === null ? null : JSON.parse(data) as T;
  }
  const db = await database();
  const row = await db.getFirstAsync<{ json_data: string }>(
    "SELECT json_data FROM api_cache WHERE cache_key = ?",
    key,
  );
  if (!row) return null;
  const data: unknown = JSON.parse(row.json_data);
  return data as T;
}

export function isOffline() {
  return offline;
}

export async function saveSession(accessToken: string, refreshToken: string) {
  await setStoredValue(ACCESS_TOKEN_KEY, accessToken);
  await setStoredValue(REFRESH_TOKEN_KEY, refreshToken);
}

/** URL of the CMS on web. Local dev serves the CMS on port 3000; production uses /admin. */
export function adminWebUrl() {
  const configured = process.env.EXPO_PUBLIC_ADMIN_URL?.trim();
  if (configured) return configured;
  if (Platform.OS !== "web" || typeof window === "undefined") return "/admin";
  const { protocol, hostname, port } = window.location;
  if (hostname === "app.tikuret.com") return "https://tikuret.com/admin";
  if (!port || port === "80" || port === "443") return "/admin";
  return `${protocol}//${hostname}:3000/admin`;
}

/** Hand off the learner web session to the CMS and return the CMS URL to open. */
export function handOffSessionToCms() {
  const target = adminWebUrl();
  if (Platform.OS !== "web" || typeof window === "undefined") return target;
  const storage = browserSessionStorage();
  const accessToken = storage.getItem(ACCESS_TOKEN_KEY);
  const refreshToken = storage.getItem(REFRESH_TOKEN_KEY);
  if (accessToken && refreshToken && target.includes("#") === false) {
    return `${target}#accessToken=${encodeURIComponent(accessToken)}&refreshToken=${encodeURIComponent(refreshToken)}`;
  }
  return target;
}

async function clearLocalUserData() {
  if (Platform.OS === "web") {
    const storage = browserSessionStorage();
    const keys: string[] = [];
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (key?.startsWith(API_CACHE_PREFIX)) keys.push(key);
    }
    for (const key of keys) storage.removeItem(key);
    return;
  }
  const db = await database();
  await db.execAsync("DELETE FROM api_cache; DELETE FROM sync_outbox;");
}

export async function clearSession() {
  sessionEpoch += 1;
  await clearLocalUserData();
  await deleteStoredValue(ACCESS_TOKEN_KEY);
  await deleteStoredValue(REFRESH_TOKEN_KEY);
  for (const listener of sessionEndedListeners) listener();
}

export async function hasSession() {
  return (await getStoredValue(ACCESS_TOKEN_KEY)) !== null;
}

async function refreshSession() {
  const refreshToken = await getStoredValue(REFRESH_TOKEN_KEY);
  if (!refreshToken) return false;
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/v1/auth/refresh`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ refreshToken }),
    });
  } catch {
    return false;
  }
  if (!response.ok) {
    await clearSession();
    return false;
  }
  const result: unknown = await response.json();
  if (
    typeof result !== "object"
    || result === null
    || !("accessToken" in result)
    || !("refreshToken" in result)
    || typeof result.accessToken !== "string"
    || typeof result.refreshToken !== "string"
  ) {
    throw new ApiError("The server returned an invalid session response.", 502, "INVALID_RESPONSE");
  }
  await saveSession(result.accessToken, result.refreshToken);
  return true;
}

async function sendRequest<T>(path: string, init: RequestInit, retryAuth: boolean): Promise<T> {
  const requestEpoch = sessionEpoch;
  const token = await getStoredValue(ACCESS_TOKEN_KEY);
  const headers = new Headers(init.headers);
  headers.set("accept", "application/json");
  if (init.body) headers.set("content-type", "application/json");
  if (token) headers.set("authorization", `Bearer ${token}`);

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, { ...init, headers });
  } catch (error) {
    if (init.method === undefined || init.method === "GET") {
      const cached = await readCache<T>(path);
      if (cached !== null) {
        setOffline(true);
        return cached;
      }
    }
    throw error;
  }

  if (response.status === 401 && retryAuth && await refreshSession()) {
    return sendRequest<T>(path, init, false);
  }
  if (response.status === 401 && retryAuth && token) {
    // The session could not be renewed. Clear it so the app can return to sign in.
    await clearSession();
  }
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    const message = typeof body === "object" && body !== null && "message" in body
      ? String(body.message)
      : `${init.method ?? "GET"} ${path} failed (${response.status}).`;
    const code = typeof body === "object" && body !== null
      && "error" in body && typeof body.error === "string"
      ? body.error
      : "REQUEST_FAILED";
    throw new ApiError(message, response.status, code);
  }

  setOffline(false);
  const result: T = await response.json();
  if (
    (init.method === undefined || init.method === "GET")
    && requestEpoch === sessionEpoch
  ) {
    await saveCache(path, result);
  }
  return result;
}

export function apiRequest<T>(path: string, init: RequestInit = {}) {
  return sendRequest<T>(path, init, true);
}

export type SyncEntityType =
  | "lesson_progress"
  | "reflection"
  | "focus_session"
  | "habit_entry"
  | "quiz_attempt";

export async function queueOperation(input: {
  entityType: SyncEntityType;
  entityId: string;
  operationType: string;
  payload?: Record<string, unknown>;
}) {
  const db = await database();
  const existing = await db.getFirstAsync<{ operation_id: string }>(
    "SELECT operation_id FROM sync_outbox WHERE entity_type = ? AND entity_id = ? AND operation_type = ? AND status = 'PENDING'",
    input.entityType,
    input.entityId,
    input.operationType,
  );
  if (existing) {
    await db.runAsync(
      "UPDATE sync_outbox SET payload_json = ? WHERE operation_id = ?",
      JSON.stringify(input.payload ?? {}),
      existing.operation_id,
    );
    return existing.operation_id;
  }
  const operationId = Crypto.randomUUID();
  await db.runAsync(
    "INSERT INTO sync_outbox (operation_id, entity_type, entity_id, operation_type, payload_json, created_at, status) VALUES (?, ?, ?, ?, ?, ?, 'PENDING')",
    operationId,
    input.entityType,
    input.entityId,
    input.operationType,
    JSON.stringify(input.payload ?? {}),
    new Date().toISOString(),
  );
  return operationId;
}

export async function queueLessonCompletion(lessonId: string) {
  return queueOperation({
    entityType: "lesson_progress",
    entityId: lessonId,
    operationType: "complete",
    payload: {},
  });
}

export async function queueLessonStage(
  lessonId: string,
  stage: LessonStage,
  reflection?: string,
) {
  return queueOperation({
    entityType: "lesson_progress",
    entityId: lessonId,
    operationType: `stage:${stage}`,
    payload: reflection !== undefined ? { stage, reflection } : { stage },
  });
}

export async function queueLessonProgress(lessonId: string, lastPosition: number) {
  return queueOperation({
    entityType: "lesson_progress",
    entityId: lessonId,
    operationType: "progress",
    payload: { lastPosition },
  });
}

export async function queueReflection(input: {
  reflectionDate: string;
  mood: number | null;
  proudOf: string | null;
  challenges: string | null;
  tomorrowIntention: string | null;
}) {
  return queueOperation({
    entityType: "reflection",
    entityId: Crypto.randomUUID(),
    operationType: "upsert",
    payload: { ...input },
  });
}

export async function queueFocusSession(input: {
  id: string;
  plannedDuration: number;
  elapsedSeconds: number;
  taskDescription: string | null;
  startedAt: string;
}) {
  return queueOperation({
    entityType: "focus_session",
    entityId: input.id,
    operationType: "complete",
    payload: {
      plannedDuration: input.plannedDuration,
      elapsedSeconds: input.elapsedSeconds,
      taskDescription: input.taskDescription,
      startedAt: input.startedAt,
    },
  });
}

export async function queueHabitEntry(habitId: string, entryDate: string, notes?: string) {
  return queueOperation({
    entityType: "habit_entry",
    entityId: habitId,
    operationType: "complete",
    payload: { entryDate, ...(notes ? { notes } : {}) },
  });
}

export async function queueQuizAttempt(input: {
  attemptId: string;
  quizId: string;
  answers: Array<{
    questionId: string;
    selectedOptionIds?: string[];
    selfAssessment?: "understood" | "review";
  }>;
  createdAt?: string;
}) {
  const operationId = await queueOperation({
    entityType: "quiz_attempt",
    entityId: input.attemptId,
    operationType: "complete",
    payload: { quizId: input.quizId, answers: input.answers },
  });
  if (input.createdAt) {
    const db = await database();
    await db.runAsync(
      "UPDATE sync_outbox SET created_at = ? WHERE operation_id = ?",
      input.createdAt,
      operationId,
    );
  }
  return operationId;
}

export async function getPendingSyncCount() {
  const db = await database();
  const row = await db.getFirstAsync<{ count: number }>(
    "SELECT COUNT(*) AS count FROM sync_outbox WHERE status = 'PENDING'",
  );
  return row?.count ?? 0;
}

export async function syncOfflineChanges() {
  const db = await database();
  const operations = await db.getAllAsync<{
    operation_id: string;
    entity_type: SyncEntityType;
    entity_id: string;
    operation_type: string;
    payload_json: string;
    created_at: string;
  }>("SELECT operation_id, entity_type, entity_id, operation_type, payload_json, created_at FROM sync_outbox WHERE status = 'PENDING' ORDER BY created_at ASC");
  if (operations.length === 0) return 0;
  let result: { results: Array<{ operationId: string; status: string; reason?: string }> };
  try {
    result = await apiRequest("/api/v1/sync", {
      method: "POST",
      body: JSON.stringify({
        operations: operations.map((operation) => ({
          operationId: operation.operation_id,
          entityType: operation.entity_type,
          entityId: operation.entity_id,
          operationType: operation.operation_type,
          payload: JSON.parse(operation.payload_json) as Record<string, unknown>,
          createdAt: operation.created_at,
        })),
      }),
    });
  } catch (error) {
    for (const operation of operations) {
      await db.runAsync(
        "UPDATE sync_outbox SET attempts = attempts + 1, last_error = ? WHERE operation_id = ?",
        error instanceof Error ? error.message.slice(0, 300) : "Sync failed.",
        operation.operation_id,
      );
    }
    throw error;
  }
  let synced = 0;
  for (const item of result.results) {
    if (item.status === "processed" || item.status === "already_processed") {
      await db.runAsync("DELETE FROM sync_outbox WHERE operation_id = ?", item.operationId);
      synced += 1;
    } else {
      await db.runAsync(
        "UPDATE sync_outbox SET status = 'FAILED', attempts = attempts + 1, last_error = ? WHERE operation_id = ?",
        item.reason ?? "The server rejected this change.",
        item.operationId,
      );
    }
  }
  return synced;
}

export async function retryFailedOperations() {
  const db = await database();
  await db.runAsync("UPDATE sync_outbox SET status = 'PENDING' WHERE status = 'FAILED'");
  return syncOfflineChanges();
}

export async function downloadLesson(lessonId: string, locale: string) {
  await apiRequest(`/api/v1/lessons/${lessonId}?locale=${locale}`);
  await apiRequest(`/api/v1/lessons/${lessonId}/content?locale=${locale}`);
  try {
    await apiRequest(`/api/v1/lessons/${lessonId}/quiz?locale=${locale}`);
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 404) throw error;
  }
  const db = await database();
  await db.runAsync(
    "INSERT OR REPLACE INTO api_cache (cache_key, json_data, updated_at) VALUES (?, ?, ?)",
    `download:${lessonId}:${locale}`,
    JSON.stringify({ locale, downloadedAt: new Date().toISOString() }),
    new Date().toISOString(),
  );
}

export async function isLessonDownloaded(lessonId: string, locale: string) {
  const db = await database();
  const row = await db.getFirstAsync<{ cache_key: string }>(
    "SELECT cache_key FROM api_cache WHERE cache_key = ?",
    `download:${lessonId}:${locale}`,
  );
  return row !== null;
}
