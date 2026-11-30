import type { Response } from "express";

export function initSse(res: Response) {
  res.status(200);
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();
}

export function sendEvent(res: Response, name: string, data: unknown) {
  if (res.writableEnded || res.destroyed) return;
  res.write(`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`);
}

/** Sends `: ping` comment lines. Returns a stop function. */
export function startPing(res: Response, everyMs = 15_000): () => void {
  const t = setInterval(() => {
    if (!res.writableEnded && !res.destroyed) res.write(": ping\n\n");
  }, everyMs);
  t.unref?.();
  return () => clearInterval(t);
}
