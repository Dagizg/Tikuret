import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import * as SQLite from "expo-sqlite";
import { Platform } from "react-native";

const DEFAULT_API_URL = Platform.OS === "android" ? "http://10.0.2.2:4000" : "http://localhost:4000";
const API_URL = process.env.EXPO_PUBLIC_API_URL ?? DEFAULT_API_URL;
const ACCESS_TOKEN_KEY = "tikuret.accessToken";
const REFRESH_TOKEN_KEY = "tikuret.refreshToken";

let databasePromise: Promise<SQLite.SQLiteDatabase> | undefined;
let offline = false;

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
  return db;
}

async function saveCache(key: string, data: unknown) {
  const db = await database();
  await db.runAsync(
    "INSERT OR REPLACE INTO api_cache (cache_key, json_data, updated_at) VALUES (?, ?, ?)",
    key,
    JSON.stringify(data),
    new Date().toISOString(),
  );
}

async function readCache<T>(key: string): Promise<T | null> {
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
  await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, accessToken);
  await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, refreshToken);
}

export async function clearSession() {
  await SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY);
  await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
}

export async function hasSession() {
  return (await SecureStore.getItemAsync(ACCESS_TOKEN_KEY)) !== null;
}

async function refreshSession() {
  const refreshToken = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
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
  const token = await SecureStore.getItemAsync(ACCESS_TOKEN_KEY);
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
        offline = true;
        return cached;
      }
    }
    throw error;
  }

  if (response.status === 401 && retryAuth && await refreshSession()) {
    return sendRequest<T>(path, init, false);
  }
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    const message = typeof body === "object" && body !== null && "message" in body
      ? String(body.message)
      : `Request failed (${response.status}).`;
    const code = typeof body === "object" && body !== null && "error" in body
      ? String(body.error)
      : "REQUEST_FAILED";
    throw new ApiError(message, response.status, code);
  }

  offline = false;
  const result: T = await response.json();
  if (init.method === undefined || init.method === "GET") await saveCache(path, result);
  return result;
}

export function apiRequest<T>(path: string, init: RequestInit = {}) {
  return sendRequest<T>(path, init, true);
}

export async function queueLessonCompletion(lessonId: string) {
  const db = await database();
  await db.runAsync(
    "INSERT OR IGNORE INTO sync_outbox (operation_id, entity_id, created_at) VALUES (?, ?, ?)",
    Crypto.randomUUID(),
    lessonId,
    new Date().toISOString(),
  );
}

export async function syncOfflineChanges() {
  const db = await database();
  const operations = await db.getAllAsync<{
    operation_id: string;
    entity_id: string;
    created_at: string;
  }>("SELECT operation_id, entity_id, created_at FROM sync_outbox WHERE status = 'PENDING' ORDER BY created_at ASC");
  if (operations.length === 0) return 0;
  const result = await apiRequest<{ results: Array<{ operationId: string; status: string }> }>("/api/v1/sync", {
    method: "POST",
    body: JSON.stringify({
      operations: operations.map((operation) => ({
        operationId: operation.operation_id,
        entityType: "lesson_progress",
        entityId: operation.entity_id,
        operationType: "complete",
        payload: {},
        createdAt: operation.created_at,
      })),
    }),
  });
  let synced = 0;
  for (const item of result.results) {
    if (item.status === "processed" || item.status === "already_processed") {
      await db.runAsync("DELETE FROM sync_outbox WHERE operation_id = ?", item.operationId);
      synced += 1;
    } else {
      await db.runAsync("UPDATE sync_outbox SET status = 'FAILED' WHERE operation_id = ?", item.operationId);
    }
  }
  return synced;
}
