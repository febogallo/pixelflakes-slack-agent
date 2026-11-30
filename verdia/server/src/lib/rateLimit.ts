import type { RequestHandler } from "express";
import { ApiError } from "./errors.js";

/** In-memory per-IP limiter (fixed window). */
export function rateLimit(max: number, windowMs: number): RequestHandler {
  const hits = new Map<string, { count: number; resetAt: number }>();
  return (req, _res, next) => {
    const now = Date.now();
    const key = req.ip || req.socket.remoteAddress || "unknown";
    let h = hits.get(key);
    if (!h || h.resetAt <= now) {
      h = { count: 0, resetAt: now + windowMs };
      hits.set(key, h);
      if (hits.size > 5000) for (const [k, v] of hits) if (v.resetAt <= now) hits.delete(k);
    }
    h.count += 1;
    if (h.count > max) return next(new ApiError(429, "RATE_LIMITED", "Too many requests. Please slow down."));
    next();
  };
}
