import { describe, expect, it } from "vitest";
import { api } from "./helpers.js";
import { tinyImage } from "./fixtures/tiny.jpg.b64.js";

const body = { images: [tinyImage], locale: "en" };

describe("POST /api/weed", () => {
  it("valid", async () => {
    const res = await api().post("/api/weed").send(body);
    expect(res.status).toBe(200);
    const r = res.body.result;
    expect(["weed", "wildflower", "cultivated", "uncertain"]).toContain(r.classification);
    expect(["keep", "remove", "monitor"]).toContain(r.recommendation);
    expect(r.status).toBe("confident");
    expect(r.scientificName).toBe("Taraxacum officinale");
  });
  it("max 2 images", async () => {
    const res = await api().post("/api/weed").send({ images: [tinyImage, tinyImage, tinyImage] });
    expect(res.status).toBe(400);
  });
  it("uncertain drops usefulness", async () => {
    const res = await api().post("/api/weed").set("x-verdia-mock-scenario", "uncertain").send(body);
    expect(res.body.result.status).toBe("uncertain");
    expect(res.body.result.usefulness).toBeNull();
  });
});

describe("POST /api/water-check", () => {
  it("valid", async () => {
    const res = await api().post("/api/water-check").send({ ...body, potType: "terracotta", lastWateredDaysAgo: 5, waterIntervalDays: 7 });
    expect(res.status).toBe(200);
    const r = res.body.result;
    expect(["now", "soon", "not_yet", "overwatered", "unclear"]).toContain(r.needsWater);
    expect(r.needsWater).toBe("soon");
    expect(r.checkAgainInDays).toBeGreaterThanOrEqual(1);
    expect(r.checkAgainInDays).toBeLessThanOrEqual(21);
  });
  it("invalid potType -> 400", async () => {
    const res = await api().post("/api/water-check").send({ ...body, potType: "glass" });
    expect(res.status).toBe(400);
  });
});

describe("POST /api/toxicity", () => {
  it("neither images nor name -> 400", async () => {
    const res = await api().post("/api/toxicity").send({ locale: "en" });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });
  it("by name", async () => {
    const res = await api().post("/api/toxicity").send({ speciesName: "Monstera", locale: "en" });
    expect(res.status).toBe(200);
    const r = res.body.result;
    const groups = r.groups.map((g: any) => g.group);
    expect(groups).toEqual(expect.arrayContaining(["cats", "dogs", "children"]));
    expect(r.ifIngested.length).toBeGreaterThan(0);
    expect(r.emergencyContacts.length).toBeGreaterThanOrEqual(1);
    expect(r.disclaimer).toMatch(/not medical or veterinary advice/);
  });
  it("by image, Spanish disclaimer and contacts", async () => {
    const res = await api().post("/api/toxicity").send({ images: [tinyImage], locale: "es" });
    expect(res.status).toBe(200);
    expect(res.body.result.disclaimer).toMatch(/no consejo médico/);
    expect(res.body.result.emergencyContacts.some((c: any) => c.phone === "+34 91 562 04 20")).toBe(true);
  });
  it("uncertain + non_toxic is downgraded to unknown", async () => {
    const res = await api().post("/api/toxicity").set("x-verdia-mock-scenario", "uncertain").send({ speciesName: "Mystery", locale: "en" });
    expect(res.body.result.status).toBe("uncertain");
    expect(res.body.result.overallRisk).toBe("unknown");
    expect(res.body.result.groups.every((g: any) => g.risk !== "non_toxic")).toBe(true);
  });
});

describe("POST /api/care-plan", () => {
  it("speciesName too short -> 400", async () => {
    const res = await api().post("/api/care-plan").send({ speciesName: "a" });
    expect(res.status).toBe(400);
  });
  it("valid", async () => {
    const res = await api().post("/api/care-plan").send({ speciesName: "Ficus lyrata" });
    expect(res.status).toBe(200);
    expect(res.body.result.matched).toBe(true);
    expect(res.body.result.careProfile).not.toBeNull();
    expect(res.body.result.commonName).toBe("Ficus lyrata");
  });
  it("not_plant scenario -> matched false", async () => {
    const res = await api().post("/api/care-plan").set("x-verdia-mock-scenario", "not_plant").send({ speciesName: "Toaster" });
    expect(res.body.result.matched).toBe(false);
    expect(res.body.result.careProfile).toBeNull();
  });
});
