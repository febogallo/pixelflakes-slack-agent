import { describe, expect, it } from "vitest";
import { api } from "./helpers.js";
import { tinyImage } from "./fixtures/tiny.jpg.b64.js";

const body = { images: [tinyImage], locale: "en" };

describe("POST /api/diagnose", () => {
  it("valid -> plan with order 1 and valid primaryIssueIndex", async () => {
    const res = await api().post("/api/diagnose").send(body);
    expect(res.status).toBe(200);
    const r = res.body.result;
    expect(r.status).toBe("confident");
    expect(r.treatmentPlan.steps[0].order).toBe(1);
    expect(r.treatmentPlan.steps).toHaveLength(4);
    expect(r.primaryIssueIndex).toBeGreaterThanOrEqual(0);
    expect(r.primaryIssueIndex).toBeLessThan(r.issues.length);
    expect(res.body.meta.mock).toBe(true);
  });

  it("scenario healthy", async () => {
    const res = await api().post("/api/diagnose").set("x-verdia-mock-scenario", "healthy").send(body);
    expect(res.body.result.status).toBe("healthy");
    expect(res.body.result.treatmentPlan).toBeNull();
    expect(res.body.result.primaryIssueIndex).toBeNull();
  });

  it("scenario uncertain and not_plant", async () => {
    const u = await api().post("/api/diagnose").set("x-verdia-mock-scenario", "uncertain").send(body);
    expect(u.body.result.status).toBe("uncertain");
    expect(u.body.result.needsAnotherPhoto).toBe(true);
    const n = await api().post("/api/diagnose").set("x-verdia-mock-scenario", "not_plant").send(body);
    expect(n.body.result.status).toBe("not_plant");
  });

  it("es locale returns Spanish", async () => {
    const res = await api().post("/api/diagnose").send({ ...body, locale: "es" });
    expect(res.body.result.issues[0].name).toMatch(/raíz/);
  });

  it("accepts plant context and notes; rejects bad gardenType", async () => {
    const ok = await api().post("/api/diagnose").send({ ...body, plant: { scientificName: null, commonName: "Fern" }, symptomsNote: "yellow", gardenType: "office" });
    expect(ok.status).toBe(200);
    const bad = await api().post("/api/diagnose").send({ ...body, gardenType: "moon" });
    expect(bad.status).toBe(400);
  });

  it("refusal -> 422", async () => {
    const res = await api().post("/api/diagnose").set("x-verdia-mock-scenario", "refusal").send(body);
    expect(res.status).toBe(422);
  });
});
