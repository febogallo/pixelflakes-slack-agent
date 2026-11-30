import type { ApiEnvelope, ApiErrorCode } from "./types";

export class ApiClientError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;
  readonly details: unknown;
  constructor(code: ApiErrorCode, status: number, message: string, details: unknown = null) {
    super(message);
    this.name = "ApiClientError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export const AI_TIMEOUT_MS = 90_000;
export const DEFAULT_TIMEOUT_MS = 15_000;

export interface RequestOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
  headers?: Record<string, string>;
}

const KNOWN: ApiErrorCode[] = [
  "VALIDATION_ERROR",
  "PAYLOAD_TOO_LARGE",
  "NOT_FOUND",
  "REFUSED",
  "RATE_LIMITED",
  "UPSTREAM_ERROR",
  "UPSTREAM_INVALID",
  "UPSTREAM_TIMEOUT",
  "CONFIG_ERROR",
  "INTERNAL",
];

/** Turns a non-2xx fetch response into an ApiClientError (spec 4.2 error shape). */
export async function errorFromResponse(res: Response): Promise<ApiClientError> {
  let code: ApiErrorCode = "INTERNAL";
  let message = `Request failed (${res.status})`;
  let details: unknown = null;
  try {
    const body = (await res.json()) as { error?: { code?: string; message?: string; details?: unknown } };
    if (body?.error) {
      if (body.error.code && (KNOWN as string[]).includes(body.error.code)) code = body.error.code as ApiErrorCode;
      if (body.error.message) message = body.error.message;
      details = body.error.details ?? null;
    }
  } catch {
    /* non-JSON error body */
  }
  return new ApiClientError(code, res.status, message, details);
}

/** Combine an optional caller signal with a timeout. Returns the signal and a cleanup. */
export function withTimeout(signal: AbortSignal | undefined, ms: number): { signal: AbortSignal; cleanup: () => void; timedOut: () => boolean } {
  const ctrl = new AbortController();
  let didTimeout = false;
  const timer = setTimeout(() => {
    didTimeout = true;
    ctrl.abort();
  }, ms);
  const onAbort = () => ctrl.abort();
  if (signal) {
    if (signal.aborted) ctrl.abort();
    else signal.addEventListener("abort", onAbort, { once: true });
  }
  return {
    signal: ctrl.signal,
    timedOut: () => didTimeout,
    cleanup: () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    },
  };
}

async function request<T>(url: string, init: RequestInit, opts: RequestOptions): Promise<ApiEnvelope<T>> {
  const t = withTimeout(opts.signal, opts.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  try {
    const res = await fetch(url, { ...init, signal: t.signal });
    if (!res.ok) throw await errorFromResponse(res);
    return (await res.json()) as ApiEnvelope<T>;
  } catch (e) {
    if (e instanceof ApiClientError) throw e;
    if (t.timedOut()) throw new ApiClientError("TIMEOUT", 0, "The request timed out");
    if (opts.signal?.aborted || (e instanceof DOMException && e.name === "AbortError")) {
      throw new ApiClientError("ABORTED", 0, "Request cancelled");
    }
    throw new ApiClientError("NETWORK", 0, "Network error");
  } finally {
    t.cleanup();
  }
}

export function apiPost<T>(path: string, body: unknown, opts: RequestOptions = {}): Promise<ApiEnvelope<T>> {
  return request<T>(
    `/api${path}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(opts.headers ?? {}) },
      body: JSON.stringify(body),
    },
    { timeoutMs: AI_TIMEOUT_MS, ...opts },
  );
}

export function apiGet<T>(path: string, query: Record<string, string | number | boolean | null | undefined> = {}, opts: RequestOptions = {}): Promise<ApiEnvelope<T>> {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) if (v != null) qs.set(k, String(v));
  const q = qs.toString();
  return request<T>(`/api${path}${q ? `?${q}` : ""}`, { method: "GET", headers: opts.headers }, opts);
}

/** Plain GET without envelope (used by /api/health). */
export async function apiGetRaw<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const t = withTimeout(opts.signal, opts.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  try {
    const res = await fetch(`/api${path}`, { signal: t.signal });
    if (!res.ok) throw await errorFromResponse(res);
    return (await res.json()) as T;
  } catch (e) {
    if (e instanceof ApiClientError) throw e;
    if (t.timedOut()) throw new ApiClientError("TIMEOUT", 0, "The request timed out");
    if (opts.signal?.aborted) throw new ApiClientError("ABORTED", 0, "Request cancelled");
    throw new ApiClientError("NETWORK", 0, "Network error");
  } finally {
    t.cleanup();
  }
}
