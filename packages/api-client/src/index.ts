export class TikuretApiClient {
  constructor(private readonly baseUrl: string) {}

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers: {
        "content-type": "application/json",
        ...init?.headers,
      },
    });
    if (!response.ok) {
      const body = await response.json().catch(() => ({ error: "Request failed" }));
      throw new Error(typeof body === "object" && "error" in body ? String(body.error) : "Request failed");
    }
    return response.json() as Promise<T>;
  }

  health() {
    return this.request<{ status: "ok" | "degraded"; database: "connected" | "unavailable" }>("/health");
  }

  register(body: import("@tikuret/contracts").RegisterInput) {
    return this.request<{ user: unknown; accessToken: string }>("/api/v1/auth/register", {
      method: "POST",
      body: JSON.stringify(body),
    });
  }

  login(body: import("@tikuret/contracts").LoginInput) {
    return this.request<{ user: unknown; accessToken: string }>("/api/v1/auth/login", {
      method: "POST",
      body: JSON.stringify(body),
    });
  }
}
