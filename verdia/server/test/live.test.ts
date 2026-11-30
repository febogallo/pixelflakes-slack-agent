// Live-layer tests with a fake Anthropic client: no network.
import Anthropic from "@anthropic-ai/sdk";
import { afterEach, describe, expect, it, vi } from "vitest";
import { setClientForTests } from "../src/anthropic/client.js";
import { callStructured } from "../src/anthropic/structured.js";
import { IdentifyOutputZ, IDENTIFY_OUTPUT } from "../src/schemas/outputs.js";
import { IDENTIFY_FIXTURE } from "../src/mock/fixtures.js";
import { ApiError, mapSdkError } from "../src/lib/errors.js";
import { api, gardenSummary, parseSse } from "./helpers.js";
import { tinyImage } from "./fixtures/tiny.jpg.b64.js";

afterEach(() => setClientForTests(null));

function fakeClient(create: (params: any, opts: any) => Promise<any>, stream?: (params: any) => any) {
  setClientForTests({ messages: { create, stream } } as unknown as Anthropic);
}
const msg = (over: Record<string, unknown>) => ({ stop_reason: "end_turn", content: [], stop_details: null, ...over });
const call = () =>
  callStructured({ system: "s", userContent: [{ type: "text", text: "t" }], schema: IDENTIFY_OUTPUT, zod: IdentifyOutputZ, effort: "medium" });

describe("callStructured", () => {
  it("sends output_config.format and effort, no thinking/temperature/prefill", async () => {
    const create = vi.fn(async () => msg({ content: [{ type: "text", text: JSON.stringify(IDENTIFY_FIXTURE.en) }] }));
    fakeClient(create);
    const { data } = await call();
    expect(data.top?.scientificName).toBe("Monstera deliciosa");
    const [params, opts] = create.mock.calls[0] as unknown as [any, any];
    expect(params.model).toBe("claude-opus-5-5");
    expect(params.output_config).toEqual({ effort: "medium", format: { type: "json_schema", schema: IDENTIFY_OUTPUT } });
    expect(params).not.toHaveProperty("thinking");
    expect(params).not.toHaveProperty("temperature");
    expect(params.messages).toHaveLength(1);
    expect(params.messages[0].role).toBe("user");
    expect(opts.timeout).toBe(120_000);
  });

  it("refusal -> 422 REFUSED with category", async () => {
    fakeClient(async () => msg({ stop_reason: "refusal", stop_details: { type: "refusal", category: "bio", explanation: null } }));
    await expect(call()).rejects.toMatchObject({ status: 422, code: "REFUSED", details: { category: "bio" } });
  });

  it("max_tokens, bad JSON, schema mismatch -> UPSTREAM_INVALID", async () => {
    fakeClient(async () => msg({ stop_reason: "max_tokens", content: [{ type: "text", text: "{" }] }));
    await expect(call()).rejects.toMatchObject({ status: 502, code: "UPSTREAM_INVALID" });
    fakeClient(async () => msg({ content: [{ type: "text", text: "not json" }] }));
    await expect(call()).rejects.toMatchObject({ code: "UPSTREAM_INVALID" });
    vi.spyOn(console, "warn").mockImplementation(() => {});
    fakeClient(async () => msg({ content: [{ type: "text", text: '{"isPlant": true}' }] }));
    await expect(call()).rejects.toMatchObject({ code: "UPSTREAM_INVALID" });
    fakeClient(async () => msg({ content: [{ type: "thinking", thinking: "x", signature: "s" }] }));
    await expect(call()).rejects.toMatchObject({ code: "UPSTREAM_INVALID" });
  });

  it("maps SDK errors with instanceof", async () => {
    const h = new Headers();
    const cases: Array<[Error, number, string]> = [
      [new Anthropic.AuthenticationError(401, {}, "bad key", h), 500, "CONFIG_ERROR"],
      [new Anthropic.PermissionDeniedError(403, {}, "no", h), 500, "CONFIG_ERROR"],
      [new Anthropic.RateLimitError(429, {}, "slow", h), 429, "RATE_LIMITED"],
      [new Anthropic.APIConnectionTimeoutError(), 504, "UPSTREAM_TIMEOUT"],
      [new Anthropic.InternalServerError(500, {}, "boom", h), 502, "UPSTREAM_ERROR"],
      [new Anthropic.BadRequestError(400, {}, "bad", h), 502, "UPSTREAM_ERROR"],
    ];
    for (const [err, status, code] of cases) {
      const m = mapSdkError(err);
      expect(m, err.constructor.name).toBeInstanceOf(ApiError);
      expect([m!.status, m!.code], err.constructor.name).toEqual([status, code]);
    }
    expect(mapSdkError(new Error("random"))).toBeNull();
  });
});

describe("live mode through HTTP", () => {
  const live = { mock: false };
  it("identify goes through callStructured and is post-processed", async () => {
    const raw = structuredClone(IDENTIFY_FIXTURE.en);
    raw.top!.confidence = 1.4;
    const create = vi.fn(async () => msg({ content: [{ type: "text", text: JSON.stringify(raw) }] }));
    fakeClient(create);
    const res = await api(live).post("/api/identify").set("x-verdia-mock-scenario", "refusal").send({ images: [tinyImage] });
    expect(res.status).toBe(200); // scenario header ignored in live mode
    expect(res.body.meta.mock).toBe(false);
    expect(res.body.result.top.confidence).toBe(1);
    const content = (create.mock.calls[0] as unknown as [any])[0].messages[0].content;
    expect(content.map((b: any) => b.type)).toEqual(["image", "text"]); // image before text
    expect(content[0].source).toMatchObject({ type: "base64", media_type: "image/jpeg" });
  });

  it("SDK rate limit -> 429, auth -> 500 CONFIG_ERROR", async () => {
    fakeClient(async () => { throw new Anthropic.RateLimitError(429, {}, "x", new Headers()); });
    expect((await api(live).post("/api/identify").send({ images: [tinyImage] })).status).toBe(429);
    fakeClient(async () => { throw new Anthropic.AuthenticationError(401, {}, "x", new Headers()); });
    const r = await api(live).post("/api/identify").send({ images: [tinyImage] });
    expect([r.status, r.body.error.code]).toEqual([500, "CONFIG_ERROR"]);
  });

  it("chat relays text deltas, proposals, done; passes strict tool + auto tool_choice", async () => {
    const listeners: Record<string, (a: any) => void> = {};
    const toolBlock = { type: "tool_use", id: "toolu_9", name: "propose_care_log", input: { plantId: "p-fern", careType: "water", date: "2026-11-30", note: null, summary: "Watered Fernando today" } };
    const bad = { type: "tool_use", id: "toolu_10", name: "propose_care_log", input: { plantId: "nope", careType: "water", date: "2026-11-30", note: null, summary: "x" } };
    const final = { stop_reason: "tool_use", stop_details: null, content: [{ type: "thinking", thinking: "..", signature: "s" }, { type: "text", text: "Done!" }, toolBlock, bad] };
    const streamFn = vi.fn(() => ({
      on(ev: string, cb: (a: any) => void) { listeners[ev] = cb; return this; },
      abort: vi.fn(),
      async finalMessage() {
        listeners.text?.("Do");
        listeners.text?.("ne!");
        listeners.contentBlock?.(toolBlock);
        listeners.contentBlock?.(bad);
        return final;
      },
    }));
    fakeClient(async () => ({}), streamFn);
    const res = await api(live)
      .post("/api/chat")
      .send({ messages: [{ role: "user", text: "I watered Fernando" }], gardenSummary: gardenSummary([{ id: "p-fern", nickname: "Fernando" }]), locale: "en", today: "2026-11-30", timezone: "UTC" })
      .buffer(true)
      .parse((r, cb) => { let d = ""; r.setEncoding("utf8"); r.on("data", (c) => (d += c)); r.on("end", () => cb(null, d)); });
    const ev = parseSse(res.body as string);
    expect(ev.map((e) => e.event)).toEqual(["start", "delta", "delta", "proposal", "done"]);
    expect(ev[0]!.data.mock).toBe(false);
    expect(ev[3]!.data).toMatchObject({ toolUseId: "toolu_9", input: { plantId: "p-fern" } });
    const done = ev[4]!.data;
    expect(done).toMatchObject({ stopReason: "tool_use", text: "Done!" });
    expect(done.apiContent).toEqual(final.content); // verbatim, incl. thinking
    const [params] = streamFn.mock.calls[0] as unknown as [any];
    expect(params.tool_choice).toEqual({ type: "auto" });
    expect(params.tools[0]).toMatchObject({ name: "propose_care_log", strict: true });
    expect(params.output_config).toEqual({ effort: "low" });
    expect(params.max_tokens).toBe(4096);
    expect(params.system[0].cache_control).toEqual({ type: "ephemeral" });
    expect(params.system[1].text).toContain("p-fern");
    expect(params).not.toHaveProperty("thinking");
  });

  it("chat refusal -> error REFUSED, no done; SDK error -> error event", async () => {
    const mkStream = (finalMessage: () => Promise<any>) => () => ({ on() { return this; }, abort() {}, finalMessage });
    const body = { messages: [{ role: "user", text: "hi" }], gardenSummary: gardenSummary(), locale: "en", today: "2026-11-30", timezone: "UTC" };
    const run = async () =>
      parseSse(((await api(live).post("/api/chat").send(body).buffer(true).parse((r, cb) => { let d = ""; r.setEncoding("utf8"); r.on("data", (c) => (d += c)); r.on("end", () => cb(null, d)); })).body) as string);
    vi.spyOn(console, "warn").mockImplementation(() => {});
    fakeClient(async () => ({}), mkStream(async () => ({ stop_reason: "refusal", stop_details: { category: null }, content: [] })));
    let ev = await run();
    expect(ev.map((e) => e.event)).toEqual(["start", "error"]);
    expect(ev[1]!.data.code).toBe("REFUSED");
    fakeClient(async () => ({}), mkStream(async () => { throw new Anthropic.RateLimitError(429, {}, "x", new Headers()); }));
    ev = await run();
    expect(ev[ev.length - 1]).toMatchObject({ event: "error", data: { code: "RATE_LIMITED" } });
  });
});
