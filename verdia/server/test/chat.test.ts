import { describe, expect, it } from "vitest";
import { buildMessages, TOOL_RESULT_TEXT, validateProposal } from "../src/anthropic/chat.js";
import { ChatRequest } from "../src/schemas/requests.js";
import { api, gardenSummary, parseSse } from "./helpers.js";
import { tinyImage } from "./fixtures/tiny.jpg.b64.js";

const base = (text: string, plants = [{ id: "p-fern", nickname: "Fernando" }]) => ({
  messages: [{ role: "user", text }],
  gardenSummary: gardenSummary(plants),
  locale: "en",
  today: "2026-11-30",
  timezone: "Europe/Madrid",
});

async function chat(body: unknown, scenario?: string) {
  let r = api().post("/api/chat").set("Content-Type", "application/json");
  if (scenario) r = r.set("x-verdia-mock-scenario", scenario);
  const res = await r.send(body as object).buffer(true).parse((resp, cb) => {
    let data = "";
    resp.setEncoding("utf8");
    resp.on("data", (c) => (data += c));
    resp.on("end", () => cb(null, data));
  });
  return { res, events: typeof res.body === "string" ? parseSse(res.body) : [] };
}

describe("POST /api/chat (mock)", () => {
  it("streams start, delta+, done with SSE headers", async () => {
    const { res, events } = await chat(base("How are my plants?"));
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toMatch(/text\/event-stream/);
    expect(res.headers["cache-control"]).toBe("no-cache, no-transform");
    expect(res.headers["x-accel-buffering"]).toBe("no");
    const names = events.map((e) => e.event);
    expect(names[0]).toBe("start");
    expect(events[0]!.data).toMatchObject({ mock: true });
    expect(names.filter((n) => n === "delta").length).toBeGreaterThanOrEqual(1);
    expect(names[names.length - 1]).toBe("done");
    expect(names.filter((n) => n === "done" || n === "error")).toHaveLength(1);
    const done = events[events.length - 1]!.data;
    expect(done.stopReason).toBe("end_turn");
    expect(done.text).toBe(events.filter((e) => e.event === "delta").map((e) => e.data.text).join(""));
    expect(done.apiContent).toEqual([{ type: "text", text: done.text }]);
  });

  it("'I watered Fernando' -> proposal before done, tool_use id matches", async () => {
    const { events } = await chat(base("I watered Fernando"));
    const names = events.map((e) => e.event);
    expect(names).toContain("proposal");
    expect(names.indexOf("proposal")).toBeLessThan(names.indexOf("done"));
    const proposal = events.find((e) => e.event === "proposal")!.data;
    expect(proposal.input).toMatchObject({ plantId: "p-fern", careType: "water", date: "2026-11-30" });
    expect(proposal.input.summary).toMatch(/Fernando/);
    const done = events.find((e) => e.event === "done")!.data;
    expect(done.stopReason).toBe("tool_use");
    const tu = done.apiContent.find((b: any) => b.type === "tool_use");
    expect(tu.id).toBe(proposal.toolUseId);
    expect(tu.name).toBe("propose_care_log");
    expect(validateProposal(proposal.input, "2026-11-30")).not.toBeNull();
  });

  it("picks the plant named in the text (Spanish)", async () => {
    const plants = [{ id: "p1", nickname: "Rex" }, { id: "p2", nickname: "Fernando" }];
    const { events } = await chat({ ...base("He regado a Fernando", plants), locale: "es" });
    expect(events.find((e) => e.event === "proposal")!.data.input.plantId).toBe("p2");
  });

  it("no plants -> no proposal", async () => {
    const { events } = await chat(base("I watered it", []));
    expect(events.some((e) => e.event === "proposal")).toBe(false);
    expect(events[events.length - 1]!.event).toBe("done");
  });

  it("last turn not user -> 400 JSON", async () => {
    const body = base("hi");
    body.messages = [{ role: "user", text: "hi" }, { role: "assistant", text: "hello", apiContent: null } as any];
    const res = await api().post("/api/chat").send(body);
    expect(res.status).toBe(400);
    expect(res.headers["content-type"]).toMatch(/json/);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("scenario refusal -> error REFUSED, no done", async () => {
    const { events } = await chat(base("hi"), "refusal");
    const names = events.map((e) => e.event);
    expect(names).toEqual(["start", "error"]);
    expect(events[1]!.data.code).toBe("REFUSED");
  });

  it("scenario upstream_error -> error UPSTREAM_ERROR", async () => {
    const { events } = await chat(base("hi"), "upstream_error");
    expect(events[events.length - 1]).toMatchObject({ event: "error", data: { code: "UPSTREAM_ERROR" } });
  });
});

describe("buildMessages", () => {
  const toolBlocks = [
    { type: "thinking", thinking: "hmm", signature: "sig" },
    { type: "text", text: "I'll log that." },
    { type: "tool_use", id: "toolu_1", name: "propose_care_log", input: { plantId: "p1" } },
  ];
  const parse = (messages: unknown[]) => ChatRequest.parse({ ...base("x"), messages }).messages;

  it("assistant apiContent with tool_use is followed by matching tool_result first", () => {
    const turns = parse([
      { role: "user", text: "I watered the fern" },
      { role: "assistant", text: "I'll log that.", apiContent: toolBlocks },
      { role: "user", text: "thanks", toolResults: [{ toolUseId: "toolu_1", status: "confirmed" }], image: tinyImage },
    ]);
    const m = buildMessages(turns);
    expect(m).toHaveLength(3);
    expect(m[1]).toEqual({ role: "assistant", content: toolBlocks }); // verbatim, thinking untouched
    const u = m[2]!.content as any[];
    expect(u.map((b) => b.type)).toEqual(["tool_result", "image", "text"]);
    expect(u[0]).toEqual({ type: "tool_result", tool_use_id: "toolu_1", content: TOOL_RESULT_TEXT.confirmed });
    expect(u[1].source).toMatchObject({ type: "base64", media_type: "image/jpeg" });
  });

  it("missing toolResult -> auto pending; unknown ids dropped; duplicates collapsed", () => {
    const blocks = [...toolBlocks, { type: "tool_use", id: "toolu_2", name: "propose_care_log", input: {} }];
    const turns = parse([
      { role: "user", text: "a" },
      { role: "assistant", text: "t", apiContent: blocks },
      { role: "user", text: "b", toolResults: [{ toolUseId: "toolu_2", status: "declined" }, { toolUseId: "toolu_2", status: "confirmed" }, { toolUseId: "bogus", status: "confirmed" }] },
    ]);
    const u = buildMessages(turns)[2]!.content as any[];
    expect(u.filter((b) => b.type === "tool_result")).toEqual([
      { type: "tool_result", tool_use_id: "toolu_1", content: TOOL_RESULT_TEXT.pending },
      { type: "tool_result", tool_use_id: "toolu_2", content: TOOL_RESULT_TEXT.declined },
    ]);
  });

  it("assistant turn without apiContent -> text block; stray toolResults dropped", () => {
    const turns = parse([
      { role: "user", text: "a" },
      { role: "assistant", text: "plain", apiContent: null },
      { role: "user", text: "b", toolResults: [{ toolUseId: "x", status: "confirmed" }] },
    ]);
    const m = buildMessages(turns);
    expect(m[1]).toEqual({ role: "assistant", content: [{ type: "text", text: "plain" }] });
    expect(m[2]).toEqual({ role: "user", content: [{ type: "text", text: "b" }] });
  });
});

describe("buildMessages image + garden summary limits", () => {
  const parse = (messages: unknown[]) => ChatRequest.parse({ ...base("x"), messages }).messages;
  it("only the last user turn keeps its image", () => {
    const turns = parse([
      { role: "user", text: "old photo", image: tinyImage },
      { role: "assistant", text: "nice", apiContent: null },
      { role: "user", text: "new photo", image: tinyImage },
    ]);
    const m = buildMessages(turns);
    expect((m[0]!.content as any[]).map((b) => b.type)).toEqual(["text"]);
    expect((m[2]!.content as any[]).map((b) => b.type)).toEqual(["image", "text"]);
  });
  it("rejects oversized garden summary strings", () => {
    const body = base("hi");
    body.gardenSummary.plants[0]!.nickname = "x".repeat(5000);
    expect(ChatRequest.safeParse(body).success).toBe(false);
  });
});

describe("validateProposal", () => {
  const ok = { plantId: "p", careType: "water", date: "2026-11-28", note: null, summary: "x" };
  it("enforces date window and known plant ids", () => {
    expect(validateProposal(ok, "2026-11-30")).not.toBeNull();
    expect(validateProposal({ ...ok, date: "2026-12-01" }, "2026-11-30")).toBeNull();
    expect(validateProposal({ ...ok, date: "2026-11-01" }, "2026-11-30")).toBeNull();
    expect(validateProposal({ ...ok, careType: "dance" }, "2026-11-30")).toBeNull();
    expect(validateProposal(ok, "2026-11-30", new Set(["other"]))).toBeNull();
  });
});
