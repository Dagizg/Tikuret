import type { Context, MiddlewareHandler } from "hono";

type Bucket = {
  count: number;
  resetAt: number;
};

const buckets = new Map<string, Bucket>();

/**
 * Small in-process rate limiter. The modular monolith runs as a single API
 * process in development and small deployments; when Tikuret scales to
 * multiple API instances this should be backed by Redis (the infrastructure
 * already provisions it) without changing the route contract.
 */
export function rateLimit(options: {
  windowMs: number;
  max: number;
  key?: (c: Context) => string;
}): MiddlewareHandler {
  return async (c, next) => {
    const now = Date.now();
    const client = c.req.header("x-forwarded-for")?.split(",")[0]?.trim()
      ?? c.req.header("x-real-ip")
      ?? "local";
    const key = `${options.key?.(c) ?? c.req.path}:${client}`;
    const existing = buckets.get(key);
    const bucket = !existing || existing.resetAt <= now
      ? { count: 0, resetAt: now + options.windowMs }
      : existing;
    bucket.count += 1;
    buckets.set(key, bucket);

    if (bucket.count > options.max) {
      const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      c.header("retry-after", String(retryAfter));
      return c.json(
        {
          error: "RATE_LIMITED",
          message: "Too many requests. Please wait a moment and try again.",
        },
        429,
      );
    }

    // Opportunistic cleanup so a long-running process does not retain old keys.
    if (buckets.size > 5000) {
      for (const [bucketKey, value] of buckets) {
        if (value.resetAt <= now) buckets.delete(bucketKey);
      }
    }

    await next();
  };
}
