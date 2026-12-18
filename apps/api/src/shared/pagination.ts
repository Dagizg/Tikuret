import type { Context } from "hono";

export type Pagination = {
  limit: number;
  offset: number;
};

/**
 * Reads `limit` and `offset` query parameters for list endpoints.
 * Returns a 400 response when a parameter is not a valid integer or is out of range.
 */
export function readPagination(
  c: Context,
  options: { defaultLimit: number; maxLimit?: number },
): Pagination | Response {
  const maxLimit = options.maxLimit ?? 100;

  let limit = options.defaultLimit;
  const rawLimit = c.req.query("limit");
  if (rawLimit !== undefined) {
    if (!/^\d+$/.test(rawLimit)) {
      return c.json(
        { error: "VALIDATION_ERROR", message: "limit must be a positive integer." },
        400,
      );
    }
    limit = Number(rawLimit);
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > maxLimit) {
      return c.json(
        {
          error: "VALIDATION_ERROR",
          message: `limit must be between 1 and ${maxLimit}.`,
        },
        400,
      );
    }
  }

  let offset = 0;
  const rawOffset = c.req.query("offset");
  if (rawOffset !== undefined) {
    if (!/^\d+$/.test(rawOffset)) {
      return c.json(
        {
          error: "VALIDATION_ERROR",
          message: "offset must be a non-negative integer.",
        },
        400,
      );
    }
    offset = Number(rawOffset);
    if (!Number.isSafeInteger(offset)) {
      return c.json(
        {
          error: "VALIDATION_ERROR",
          message: "offset must be a non-negative integer.",
        },
        400,
      );
    }
  }

  return { limit, offset };
}
