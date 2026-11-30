import { describe, expect, it } from "vitest";
import { SseParser, streamChat, dispatchSse, type ChatHandlers } from "../api/chatStream";
import type { ChatRequest } from "../api/types";

const REQ: ChatRequest = {
  messages: [{ role: "user", text: "hi" }],
  gardenSummary: { userName: null, location: null, weatherToday: null, gardens: [], plants: [], premium: false },
  locale: "en",
  today: "2026-07-15",
  timezone: "UTC",
};

function sse(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

function streamFrom(chunks: string[]): Response {
  const enc = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(c) {
      for (const ch of chunks) c.enqueue(enc.encode(ch));
      c.close();
    },
  });
  return new Response(body, { status: 200, headers: { "Content-Type": "text/event-stream" } });
}

describe("SseParser", () => {
  it("parses a complete event", () => {
    const p = new SseParser();
    expect(p.push('event: delta\ndata: {"text":"hi"}\n\n')).toEqual([{ event: "delta", data: '{"text":"hi"}' }]);
  });
  it("handles events split across chunks at any byte boundary", () => {
    const full = sse("start", { messageId: "m", mock: true }) + sse("delta", { text: "Hel" }) + sse("delta", { text: "lo" });
    for (let cut = 1; cut < full.length; cut++) {
      const p = new SseParser();
      const got = [...p.push(full.slice(0, cut)), ...p.push(full.slice(cut))];
      expect(got.map((m) => m.event)).toEqual(["start", "delta", "delta"]);
      expect(JSON.parse(got[2].data).text).toBe("lo");
    }
  });
  it("ignores ': ping' comments, even between events and mid-stream", () => {
    const p = new SseParser();
    const got = [...p.push(": ping\n\n"), ...p.push('event: delta\n: ping\ndata: {"text":"x"}\n\n'), ...p.push(": ping\n")];
    expect(got).toEqual([{ event: "delta", data: '{"text":"x"}' }]);
  });
  it("joins multi-line data with newlines", () => {
    const p = new SseParser();
    const got = p.push("event: delta\ndata: line1\ndata: line2\ndata: line3\n\n");
    expect(got).toEqual([{ event: "delta", data: "line1\nline2\nline3" }]);
  });
  it("supports CRLF, including a CR/LF pair split across chunks", () => {
    const p = new SseParser();
    const got = [...p.push("event: done\r"), ...p.push('\ndata: {"a":1}\r\n\r'), ...p.push("\n")];
    expect(got).toEqual([{ event: "done", data: '{"a":1}' }]);
  });
  it("does not emit an event for an unterminated tail", () => {
    const p = new SseParser();
    expect(p.push('event: delta\ndata: {"text":"x"}\n')).toEqual([]);
    expect(p.end()).toEqual([]);
  });
});

describe("dispatchSse", () => {
  it("routes events and flags terminal ones", () => {
    const seen: string[] = [];
    const h: ChatHandlers = {
      onStart: () => seen.push("start"),
      onDelta: (e) => seen.push("delta:" + e.text),
      onProposal: (e) => seen.push("proposal:" + e.toolUseId),
      onDone: () => seen.push("done"),
      onError: (e) => seen.push("error:" + e.code),
    };
    expect(dispatchSse({ event: "start", data: "{}" }, h)).toBe(false);
    expect(dispatchSse({ event: "delta", data: '{"text":"a"}' }, h)).toBe(false);
    expect(dispatchSse({ event: "proposal", data: '{"toolUseId":"t1"}' }, h)).toBe(false);
    expect(dispatchSse({ event: "error", data: '{"code":"REFUSED","message":"no"}' }, h)).toBe(true);
    expect(dispatchSse({ event: "nonsense", data: "{}" }, h)).toBe(false);
    expect(dispatchSse({ event: "delta", data: "not json" }, h)).toBe(false);
    expect(seen).toEqual(["start", "delta:a", "proposal:t1", "error:REFUSED"]);
  });
});

describe("streamChat", () => {
  it("relays the full event order with chunks split mid-event", async () => {
    const text =
      sse("start", { messageId: "m1", mock: true }) +
      ": ping\n\n" +
      sse("delta", { text: "Hello " }) +
      sse("delta", { text: "there" }) +
      sse("proposal", { toolUseId: "toolu_1", input: { plantId: "p", careType: "water", date: "2026-07-15", note: null, summary: "Watered" } }) +
      sse("done", { stopReason: "tool_use", text: "Hello there", apiContent: [{ type: "text", text: "Hello there" }] });
    const chunks = [text.slice(0, 30), text.slice(30, 111), text.slice(111, 200), text.slice(200)];
    const seen: string[] = [];
    let doneText = "";
    await streamChat(
      REQ,
      {
        onStart: (e) => seen.push("start:" + e.messageId),
        onDelta: (e) => seen.push("delta:" + e.text),
        onProposal: (e) => seen.push("proposal:" + e.input.careType),
        onDone: (e) => {
          seen.push("done");
          doneText = e.text;
        },
        onError: () => seen.push("error"),
      },
      { fetchImpl: (async () => streamFrom(chunks)) as unknown as typeof fetch },
    );
    expect(seen).toEqual(["start:m1", "delta:Hello ", "delta:there", "proposal:water", "done"]);
    expect(doneText).toBe("Hello there");
  });

  it("reports a REFUSED error event and stops", async () => {
    const errors: string[] = [];
    await streamChat(
      REQ,
      { onError: (e) => errors.push(e.code), onDone: () => errors.push("done") },
      { fetchImpl: (async () => streamFrom([sse("start", {}), sse("error", { code: "REFUSED", message: "x" })])) as unknown as typeof fetch },
    );
    expect(errors).toEqual(["REFUSED"]);
  });

  it("maps a JSON error response (before streaming) to onError", async () => {
    const res = new Response(JSON.stringify({ error: { code: "VALIDATION_ERROR", message: "bad", details: null } }), { status: 400 });
    const errors: Array<{ code: string; message: string }> = [];
    await streamChat(REQ, { onError: (e) => errors.push(e) }, { fetchImpl: (async () => res) as unknown as typeof fetch });
    expect(errors).toEqual([{ code: "VALIDATION_ERROR", message: "bad" }]);
  });

  it("emits exactly one error when the stream ends without a terminal event", async () => {
    const errors: string[] = [];
    await streamChat(
      REQ,
      { onError: (e) => errors.push(e.code) },
      { fetchImpl: (async () => streamFrom([sse("start", {}), sse("delta", { text: "a" })])) as unknown as typeof fetch },
    );
    expect(errors).toEqual(["INTERNAL"]);
  });

  it("maps a network failure to NETWORK and stays silent on abort", async () => {
    const errors: string[] = [];
    await streamChat(REQ, { onError: (e) => errors.push(e.code) }, { fetchImpl: (async () => { throw new TypeError("offline"); }) as unknown as typeof fetch });
    expect(errors).toEqual(["NETWORK"]);

    const ctrl = new AbortController();
    ctrl.abort();
    const aborted: string[] = [];
    await streamChat(
      REQ,
      { onError: (e) => aborted.push(e.code) },
      {
        signal: ctrl.signal,
        fetchImpl: (async () => {
          throw new DOMException("aborted", "AbortError");
        }) as unknown as typeof fetch,
      },
    );
    expect(aborted).toEqual([]);
  });
});
