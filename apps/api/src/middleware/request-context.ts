import { randomUUID } from "node:crypto";
import type { MiddlewareHandler } from "hono";
import { logger } from "../shared/logger.js";
import type { Variables } from "../types.js";

const requestIdPattern = /^[A-Za-z0-9._-]{1,128}$/;

export function requestContext(): MiddlewareHandler<{ Variables: Variables }> {
  return async (c, next) => {
    const incoming = c.req.header("x-request-id")?.trim();
    const requestId =
      incoming && requestIdPattern.test(incoming) ? incoming : randomUUID();
    c.set("requestId", requestId);
    const startedAt = performance.now();
    try {
      await next();
    } catch (error) {
      c.header("X-Request-Id", requestId);
      throw error;
    }
    const durationMs = Math.round(performance.now() - startedAt);
    c.header("X-Request-Id", requestId);
    const fields = {
      requestId,
      method: c.req.method,
      path: c.req.path,
      status: c.res.status,
      durationMs,
    };
    if (c.res.status >= 500) {
      logger.error(fields, "request.failed");
    } else if (c.res.status >= 400) {
      logger.warn(fields, "request.completed");
    } else {
      logger.info(fields, "request.completed");
    }
  };
}
