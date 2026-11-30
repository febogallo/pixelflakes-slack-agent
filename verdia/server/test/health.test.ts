import { describe, expect, it } from "vitest";
import { api } from "./helpers.js";
import { tinyImage } from "./fixtures/tiny.jpg.b64.js";

describe("health and errors", () => {
  it("GET /api/health reports mock mode", async () => {
    const res = await api().get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: "ok", mode: "mock", model: "claude-opus-5-5", weather: "mock", version: "0.1.0" });
    expect(new Date(res.body.time).toString()).not.toBe("Invalid Date");
  });

  it("unknown /api route -> 404 NOT_FOUND", async () => {
    const res = await api().get("/api/x");
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
    expect(res.body.error).toHaveProperty("message");
    expect(res.body.error).toHaveProperty("details");
  });

  it("malformed JSON -> 400 VALIDATION_ERROR", async () => {
    const res = await api().post("/api/identify").set("Content-Type", "application/json").send("{not json");
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("body > 12 MB -> 413 PAYLOAD_TOO_LARGE", async () => {
    const big = JSON.stringify({ images: [{ mediaType: "image/jpeg", data: "A".repeat(13 * 1024 * 1024) }] });
    const res = await api().post("/api/identify").set("Content-Type", "application/json").send(big);
    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe("PAYLOAD_TOO_LARGE");
  });

  it("validation errors carry flattened zod details", async () => {
    const res = await api().post("/api/identify").send({ images: [{ ...tinyImage, mediaType: "image/gif" }] });
    expect(res.status).toBe(400);
    expect(res.body.error.details).toHaveProperty("fieldErrors");
  });

  it("rate limiter: request over the limit -> 429 RATE_LIMITED", async () => {
    const app = api({ rateLimitMax: 3 });
    for (let i = 0; i < 3; i++) {
      const ok = await app.get("/api/search").query({ q: "pothos" });
      expect(ok.status).toBe(200);
    }
    const res = await app.get("/api/search").query({ q: "pothos" });
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe("RATE_LIMITED");
    // non-AI routes are not limited
    expect((await app.get("/api/health")).status).toBe(200);
  });

  it("rate limiter: the 61st AI request within the window -> 429 with default config", async () => {
    const app = api();
    let last = 0;
    for (let i = 0; i < 61; i++) last = (await app.get("/api/search").query({ q: "ficus" })).status;
    expect(last).toBe(429);
  });
});
