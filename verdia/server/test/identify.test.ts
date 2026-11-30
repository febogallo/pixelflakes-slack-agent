import { describe, expect, it } from "vitest";
import { api } from "./helpers.js";
import { tinyImage } from "./fixtures/tiny.jpg.b64.js";

const body = { images: [tinyImage], locale: "en" };

describe("POST /api/identify", () => {
  it("valid -> 200 with envelope", async () => {
    const res = await api().post("/api/identify").send(body);
    expect(res.status).toBe(200);
    expect(res.body.meta).toMatchObject({ mock: true, model: "claude-opus-5-5" });
    expect(typeof res.body.meta.latencyMs).toBe("number");
    const r = res.body.result;
    expect(r.status).toBe("confident");
    expect(r.top.scientificName).toBe("Monstera deliciosa");
    expect(r.alternatives.length).toBeLessThanOrEqual(3);
    expect(Number.isInteger(r.careProfile.waterIntervalDays)).toBe(true);
    expect(r.careProfile.waterIntervalDays).toBeGreaterThanOrEqual(1);
    expect(r.careProfile.waterIntervalDays).toBeLessThanOrEqual(60);
  });

  it("images: [] -> 400", async () => {
    const res = await api().post("/api/identify").send({ images: [] });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("bad base64 characters -> 400", async () => {
    const res = await api().post("/api/identify").send({ images: [{ mediaType: "image/jpeg", data: "!".repeat(200) }] });
    expect(res.status).toBe(400);
  });

  it("more than 3 images -> 400", async () => {
    const res = await api().post("/api/identify").send({ images: [tinyImage, tinyImage, tinyImage, tinyImage] });
    expect(res.status).toBe(400);
  });

  it("scenario not_plant", async () => {
    const res = await api().post("/api/identify").set("x-verdia-mock-scenario", "not_plant").send(body);
    expect(res.status).toBe(200);
    expect(res.body.result.status).toBe("not_plant");
    expect(res.body.result.top).toBeNull();
    expect(res.body.result.careProfile).toBeNull();
  });

  it("scenario uncertain", async () => {
    const res = await api().post("/api/identify").set("x-verdia-mock-scenario", "uncertain").send(body);
    expect(res.body.result.status).toBe("uncertain");
    expect(res.body.result.needsAnotherPhoto).toBe(true);
    expect(res.body.result.photoTip).toBeTruthy();
  });

  it("scenario refusal -> 422 REFUSED with details.category", async () => {
    const res = await api().post("/api/identify").set("x-verdia-mock-scenario", "refusal").send(body);
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe("REFUSED");
    expect(res.body.error.details).toHaveProperty("category");
  });

  it("scenario upstream_error -> 502", async () => {
    const res = await api().post("/api/identify").set("x-verdia-mock-scenario", "upstream_error").send(body);
    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe("UPSTREAM_ERROR");
  });

  it("scenario invalid -> 502 UPSTREAM_INVALID", async () => {
    const res = await api().post("/api/identify").set("x-verdia-mock-scenario", "invalid").send(body);
    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe("UPSTREAM_INVALID");
  });

  it("es locale returns the Spanish fixture", async () => {
    const res = await api().post("/api/identify").send({ ...body, locale: "es" });
    expect(res.body.result.top.commonNames).toContain("Costilla de Adán");
  });
});
