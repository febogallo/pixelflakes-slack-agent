// POST /api/chat → Server-Sent Events over fetch + ReadableStream (SPEC 4.10).
import { ApiClientError, errorFromResponse, withTimeout } from "./client";
import type {
  ApiErrorCode,
  ChatDeltaEvent,
  ChatDoneEvent,
  ChatProposalEvent,
  ChatRequest,
  ChatStartEvent,
} from "./types";

export interface SseMessage {
  event: string;
  data: string;
}

/**
 * Incremental SSE parser. Feed arbitrary string chunks (events may be split anywhere, including inside a
 * line or between "\r" and "\n"). Handles `: comment` lines (pings), multi-line `data:` and CRLF.
 */
export class SseParser {
  private buf = "";
  private event = "";
  private data: string[] = [];
  private hasData = false;
  private lastWasCR = false;

  push(chunk: string): SseMessage[] {
    const out: SseMessage[] = [];
    let s = chunk;
    if (this.lastWasCR && s.startsWith("\n")) s = s.slice(1);
    this.lastWasCR = s.endsWith("\r");
    this.buf += s;
    for (;;) {
      const m = /\r\n|\n|\r/.exec(this.buf);
      if (!m) break;
      // a bare trailing "\r" might be the first half of "\r\n": wait for more input
      if (m[0] === "\r" && m.index + 1 === this.buf.length) {
        const line = this.buf.slice(0, m.index);
        this.buf = "";
        this.lastWasCR = true;
        this.line(line, out);
        break;
      }
      const line = this.buf.slice(0, m.index);
      this.buf = this.buf.slice(m.index + m[0].length);
      this.line(line, out);
    }
    return out;
  }

  /** Flush any complete event left when the stream ends (a final event without a blank line is dropped, per the SSE spec). */
  end(): SseMessage[] {
    const out: SseMessage[] = [];
    if (this.buf) {
      this.line(this.buf, out);
      this.buf = "";
    }
    return out;
  }

  private line(line: string, out: SseMessage[]): void {
    if (line === "") {
      if (this.hasData || this.event) out.push({ event: this.event || "message", data: this.data.join("\n") });
      this.event = "";
      this.data = [];
      this.hasData = false;
      return;
    }
    if (line.startsWith(":")) return; // comment / ping
    const i = line.indexOf(":");
    const field = i === -1 ? line : line.slice(0, i);
    let value = i === -1 ? "" : line.slice(i + 1);
    if (value.startsWith(" ")) value = value.slice(1);
    if (field === "event") this.event = value;
    else if (field === "data") {
      this.data.push(value);
      this.hasData = true;
    }
  }
}

export interface ChatHandlers {
  onStart?: (e: ChatStartEvent) => void;
  onDelta?: (e: ChatDeltaEvent) => void;
  onProposal?: (e: ChatProposalEvent) => void;
  onDone?: (e: ChatDoneEvent) => void;
  onError?: (e: { code: ApiErrorCode; message: string }) => void;
}

export interface StreamChatOptions {
  signal?: AbortSignal;
  /** Overall cap for the whole stream. Default 120 s. */
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  headers?: Record<string, string>;
}

/** Dispatches parsed SSE messages to the handlers. Returns true once a terminal event (done/error) was seen. */
export function dispatchSse(msg: SseMessage, h: ChatHandlers): boolean {
  let data: unknown;
  try {
    data = JSON.parse(msg.data);
  } catch {
    return false;
  }
  switch (msg.event) {
    case "start":
      h.onStart?.(data as ChatStartEvent);
      return false;
    case "delta":
      h.onDelta?.(data as ChatDeltaEvent);
      return false;
    case "proposal":
      h.onProposal?.(data as ChatProposalEvent);
      return false;
    case "done":
      h.onDone?.(data as ChatDoneEvent);
      return true;
    case "error": {
      const e = data as { code?: ApiErrorCode; message?: string };
      h.onError?.({ code: e.code ?? "INTERNAL", message: e.message ?? "Chat error" });
      return true;
    }
    default:
      return false;
  }
}

/**
 * Sends the chat request and relays SSE events to the handlers. Resolves when the stream ends.
 * Abort via `signal` (the caller already knows it aborted; no onError is fired for aborts).
 * Every non-aborted run ends with exactly one onDone or onError call.
 */
export async function streamChat(req: ChatRequest, handlers: ChatHandlers, opts: StreamChatOptions = {}): Promise<void> {
  const f = opts.fetchImpl ?? fetch;
  const t = withTimeout(opts.signal, opts.timeoutMs ?? 120_000);
  let terminal = false;
  const wrapped: ChatHandlers = {
    ...handlers,
    onDone: (e) => {
      terminal = true;
      handlers.onDone?.(e);
    },
    onError: (e) => {
      terminal = true;
      handlers.onError?.(e);
    },
  };
  try {
    const res = await f("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "text/event-stream", ...(opts.headers ?? {}) },
      body: JSON.stringify(req),
      signal: t.signal,
    });
    if (!res.ok) {
      const err = await errorFromResponse(res);
      wrapped.onError?.({ code: err.code, message: err.message });
      return;
    }
    if (!res.body) throw new ApiClientError("NETWORK", 0, "No response body");
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    const parser = new SseParser();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      for (const m of parser.push(decoder.decode(value, { stream: true }))) {
        if (dispatchSse(m, wrapped)) {
          void reader.cancel().catch(() => undefined);
          return;
        }
      }
    }
    for (const m of parser.push(decoder.decode())) if (dispatchSse(m, wrapped)) return;
    for (const m of parser.end()) if (dispatchSse(m, wrapped)) return;
    if (!terminal) wrapped.onError?.({ code: "INTERNAL", message: "The stream ended unexpectedly" });
  } catch (e) {
    if (terminal) return;
    if (t.timedOut()) wrapped.onError?.({ code: "TIMEOUT", message: "The request timed out" });
    else if (opts.signal?.aborted || (e instanceof DOMException && e.name === "AbortError")) return;
    else wrapped.onError?.({ code: "NETWORK", message: e instanceof Error ? e.message : "Network error" });
  } finally {
    t.cleanup();
  }
}
