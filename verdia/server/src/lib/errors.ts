import Anthropic from "@anthropic-ai/sdk";
import type { NextFunction, Request, RequestHandler, Response } from "express";

export type ErrorCode =
  | "VALIDATION_ERROR"
  | "PAYLOAD_TOO_LARGE"
  | "NOT_FOUND"
  | "REFUSED"
  | "RATE_LIMITED"
  | "UPSTREAM_ERROR"
  | "UPSTREAM_INVALID"
  | "UPSTREAM_TIMEOUT"
  | "CONFIG_ERROR"
  | "INTERNAL";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: ErrorCode,
    message: string,
    public details: unknown = null,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function errorBody(code: ErrorCode, message: string, details: unknown = null) {
  return { error: { code, message, details } };
}

/** Map Anthropic SDK errors (most specific first) to ApiError. Returns null if not an SDK error. */
export function mapSdkError(err: unknown): ApiError | null {
  if (err instanceof ApiError) return err;
  if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) {
    return new ApiError(500, "CONFIG_ERROR", "The AI service is not configured correctly (invalid API key).");
  }
  if (err instanceof Anthropic.RateLimitError) {
    return new ApiError(429, "RATE_LIMITED", "The AI service is busy. Please try again in a moment.");
  }
  if (err instanceof Anthropic.APIConnectionTimeoutError) {
    return new ApiError(504, "UPSTREAM_TIMEOUT", "The AI service timed out. Please try again.");
  }
  if (err instanceof Anthropic.APIError) {
    return new ApiError(502, "UPSTREAM_ERROR", "The AI service returned an error. Please try again.");
  }
  return null;
}

export function asyncHandler(fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>): RequestHandler {
  return (req, res, next) => {
    fn(req, res, next).catch(next);
  };
}

export function notFound(_req: Request, _res: Response, next: NextFunction) {
  next(new ApiError(404, "NOT_FOUND", "Unknown API route."));
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  let apiErr: ApiError;
  const e = err as { type?: string; status?: number } | null;
  if (err instanceof ApiError) apiErr = err;
  else if (e?.type === "entity.parse.failed") apiErr = new ApiError(400, "VALIDATION_ERROR", "Malformed JSON body.");
  else if (e?.type === "entity.too.large") apiErr = new ApiError(413, "PAYLOAD_TOO_LARGE", "Request body is too large (max 12 MB).");
  else {
    const mapped = mapSdkError(err);
    if (mapped) apiErr = mapped;
    else {
      console.error("[verdia] unhandled error:", err);
      apiErr = new ApiError(500, "INTERNAL", "Something went wrong on the server.");
    }
  }
  if (res.headersSent) {
    res.end();
    return;
  }
  res.status(apiErr.status).json(errorBody(apiErr.code, apiErr.message, apiErr.details));
}
