import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  platform: { OS: "web" },
  secureStore: {
    getItemAsync: vi.fn(),
    setItemAsync: vi.fn(),
    deleteItemAsync: vi.fn(),
  },
  sqlite: {
    openDatabaseAsync: vi.fn(),
    db: {
      execAsync: vi.fn().mockResolvedValue(undefined),
      getAllAsync: vi.fn().mockResolvedValue([]),
      runAsync: vi.fn(),
      getFirstAsync: vi.fn(),
    },
  },
}));

vi.mock("react-native", () => ({ Platform: mocks.platform }));
vi.mock("expo-secure-store", () => mocks.secureStore);
vi.mock("expo-crypto", () => ({}));
vi.mock("expo-sqlite", () => mocks.sqlite);

import { apiRequest, clearSession, hasSession, saveSession } from "./api.js";

const values = new Map<string, string>();
const sessionStorageMock = {
  get length() {
    return values.size;
  },
  key: vi.fn((index: number) => Array.from(values.keys())[index] ?? null),
  getItem: vi.fn((key: string) => values.get(key) ?? null),
  setItem: vi.fn((key: string, value: string) => values.set(key, value)),
  removeItem: vi.fn((key: string) => values.delete(key)),
};
const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");

describe("session storage", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    if (originalWindow) {
      Object.defineProperty(globalThis, "window", originalWindow);
    } else {
      Reflect.deleteProperty(globalThis, "window");
    }
  });

  beforeEach(() => {
    values.clear();
    vi.clearAllMocks();
    mocks.platform.OS = "web";
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: { sessionStorage: sessionStorageMock },
    });
  });

  it("uses browser session storage on web", async () => {
    await saveSession("access-token", "refresh-token");

    expect(await hasSession()).toBe(true);
    expect(sessionStorageMock.getItem("tikuret.accessToken")).toBe("access-token");
    expect(sessionStorageMock.getItem("tikuret.refreshToken")).toBe("refresh-token");
    sessionStorageMock.setItem("tikuret.apiCache:/api/v1/users/me", "{}");

    await clearSession();

    expect(await hasSession()).toBe(false);
    expect(sessionStorageMock.getItem("tikuret.apiCache:/api/v1/users/me")).toBeNull();
    expect(mocks.secureStore.setItemAsync).not.toHaveBeenCalled();
  });

  it("uses SecureStore on native platforms", async () => {
    mocks.platform.OS = "android";
    mocks.secureStore.getItemAsync.mockResolvedValue("access-token");

    expect(await hasSession()).toBe(true);
    expect(mocks.secureStore.getItemAsync).toHaveBeenCalledWith("tikuret.accessToken");
  });

  it("clears cached data and the offline outbox when signing out on native", async () => {
    mocks.platform.OS = "android";
    mocks.sqlite.openDatabaseAsync.mockResolvedValue(mocks.sqlite.db);

    await clearSession();

    expect(mocks.sqlite.db.execAsync).toHaveBeenCalledWith(
      "DELETE FROM api_cache; DELETE FROM sync_outbox;",
    );
  });

  it("includes the request path in fallback HTTP errors", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 400 })));

    await expect(apiRequest("/api/v1/goals")).rejects.toMatchObject({
      message: "GET /api/v1/goals failed (400).",
      status: 400,
    });
  });

  it("uses browser session storage for web API cache", async () => {
    const payload = { id: "module-1" };
    vi.stubGlobal(
      "fetch",
      vi.fn()
        .mockResolvedValueOnce(new Response(JSON.stringify(payload)))
        .mockRejectedValueOnce(new Error("Network unavailable")),
    );

    await expect(apiRequest("/api/v1/modules/module-1")).resolves.toEqual(payload);
    await expect(apiRequest("/api/v1/modules/module-1")).resolves.toEqual(payload);
    expect(sessionStorageMock.getItem("tikuret.apiCache:/api/v1/modules/module-1"))
      .toBe(JSON.stringify(payload));
  });
});
