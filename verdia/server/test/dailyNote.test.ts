import { describe, expect, it, vi, afterEach } from "vitest";
import { ai } from "../src/services/ai.js";
import { api } from "./helpers.js";

afterEach(() => vi.restoreAllMocks());

describe("GET /api/daily-note", () => {
  it("missing date -> 400", async () => {
    expect((await api().get("/api/daily-note").query({ locale: "en", due: 1, overdue: 0 })).status).toBe(400);
  });

  it("valid -> note <= 280 chars and mood enum", async () => {
    const res = await api().get("/api/daily-note").query({ date: "2026-11-30", due: 2, overdue: 0, plants: "Fernando,Rex", weather: "sunny", tMax: 21 });
    expect(res.status).toBe(200);
    expect(res.body.result.note.length).toBeLessThanOrEqual(280);
    expect(["happy", "thinking", "worried", "celebrating"]).toContain(res.body.result.mood);
  });

  it("mood reflects sick plants (mock)", async () => {
    const res = await api().get("/api/daily-note").query({ date: "2026-11-30", due: 0, overdue: 0, sick: 1 });
    expect(res.body.result.mood).toBe("worried");
  });

  it("second identical call hits the cache (service called once)", async () => {
    const spy = vi.spyOn(ai, "dailyNote");
    const app = api();
    const q = { date: "2026-11-30", due: 1, overdue: 0, locale: "es" };
    const a = await app.get("/api/daily-note").query(q);
    const b = await app.get("/api/daily-note").query(q);
    expect(a.status).toBe(200);
    expect(b.body.result).toEqual(a.body.result);
    expect(spy).toHaveBeenCalledTimes(1);
    await app.get("/api/daily-note").query({ ...q, date: "2026-12-01" });
    expect(spy).toHaveBeenCalledTimes(2);
  });
});
