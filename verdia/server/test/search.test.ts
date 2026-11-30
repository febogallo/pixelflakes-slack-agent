import { describe, expect, it } from "vitest";
import { api } from "./helpers.js";

describe("GET /api/search", () => {
  it("q too short -> 400", async () => {
    expect((await api().get("/api/search").query({ q: "a" })).status).toBe(400);
  });
  it("valid -> items with valid kinds", async () => {
    const res = await api().get("/api/search").query({ q: "pothos", locale: "en" });
    expect(res.status).toBe(200);
    expect(res.body.result.query).toBe("pothos");
    expect(res.body.result.items.length).toBeGreaterThan(0);
    for (const i of res.body.result.items) expect(["species", "care_tip", "disease"]).toContain(i.kind);
  });
  it("scenario refusal bypasses cache -> 422", async () => {
    const app = api();
    await app.get("/api/search").query({ q: "pothos" });
    const res = await app.get("/api/search").query({ q: "pothos" }).set("x-verdia-mock-scenario", "refusal");
    expect(res.status).toBe(422);
  });
});
