import type { RequestHandler } from "express";
import type { ZodTypeAny, z } from "zod";
import { ApiError } from "./errors.js";

/** Parsed input is stored on res.locals.input. */
export function validateBody<S extends ZodTypeAny>(schema: S): RequestHandler {
  return (req, res, next) => {
    const parsed = schema.safeParse(req.body ?? {});
    if (!parsed.success) return next(new ApiError(400, "VALIDATION_ERROR", "Invalid request body.", parsed.error.flatten()));
    res.locals.input = parsed.data;
    next();
  };
}

export function validateQuery<S extends ZodTypeAny>(schema: S): RequestHandler {
  return (req, res, next) => {
    const parsed = schema.safeParse(req.query ?? {});
    if (!parsed.success) return next(new ApiError(400, "VALIDATION_ERROR", "Invalid query parameters.", parsed.error.flatten()));
    res.locals.input = parsed.data;
    next();
  };
}

export function inputOf<S extends ZodTypeAny>(res: { locals: Record<string, any> }, _schema: S): z.infer<S> {
  return res.locals.input as z.infer<S>;
}
