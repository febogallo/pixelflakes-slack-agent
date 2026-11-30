import { describe, expect, it } from "vitest";
import { IDENTIFY_FIXTURE, DIAGNOSE_FIXTURE, TOXICITY_FIXTURE, WEED_FIXTURE } from "../src/mock/fixtures.js";
import {
  clampCareProfile, processDailyNote, processDiagnose, processIdentify, processToxicity, processWaterCheck, processWeed,
  statusFromConfidence,
} from "../src/lib/postprocess.js";

const withTop = (confidence: number) => {
  const f = structuredClone(IDENTIFY_FIXTURE.en);
  f.top!.confidence = confidence;
  return f;
};

describe("identify post-processing", () => {
  it("clamps confidence 1.4 -> 1", () => {
    const r = processIdentify(withTop(1.4), "en");
    expect(r.top!.confidence).toBe(1);
    expect(r.status).toBe("confident");
  });
  it("0.8 confident, 0.6 likely, 0.3 uncertain (+needsAnotherPhoto, photoTip)", () => {
    expect(processIdentify(withTop(0.8), "en").status).toBe("confident");
    expect(processIdentify(withTop(0.6), "en").status).toBe("likely");
    const u = processIdentify(withTop(0.3), "es");
    expect(u.status).toBe("uncertain");
    expect(u.needsAnotherPhoto).toBe(true);
    expect(u.photoTip).toBeTruthy();
    expect(u.photoTip).toMatch(/foto/);
  });
  it("thresholds at the boundaries", () => {
    expect(statusFromConfidence(0.75)).toBe("confident");
    expect(statusFromConfidence(0.5)).toBe("likely");
    expect(statusFromConfidence(0.4999)).toBe("uncertain");
    expect(statusFromConfidence(-3)).toBe("uncertain");
  });
  it("alternatives sorted desc, capped at 3, deduplicated against top", () => {
    const f = withTop(0.9);
    f.alternatives = [
      { scientificName: "A a", commonName: "a", confidence: 0.1, distinguishingFeature: "x" },
      { scientificName: "monstera deliciosa ", commonName: "dup", confidence: 0.5, distinguishingFeature: "x" },
      { scientificName: "B b", commonName: "b", confidence: 0.3, distinguishingFeature: "x" },
      { scientificName: "C c", commonName: "c", confidence: 0.2, distinguishingFeature: "x" },
      { scientificName: "D d", commonName: "d", confidence: 0.05, distinguishingFeature: "x" },
    ];
    const r = processIdentify(f, "en");
    expect(r.alternatives.map((a) => a.scientificName)).toEqual(["B b", "C c", "A a"]);
  });
  it("not a plant nulls everything", () => {
    const f = withTop(0.9);
    f.isPlant = false;
    const r = processIdentify(f, "en");
    expect(r).toMatchObject({ status: "not_plant", top: null, careProfile: null, toxicity: null, alternatives: [] });
  });
  it("clamps the care profile", () => {
    const cp = { ...IDENTIFY_FIXTURE.en.careProfile!, waterIntervalDays: 400, fertilizeIntervalDays: 1, mistIntervalDays: 99, winterWaterMultiplier: 9, lightLuxMin: 90000, lightLuxMax: 10, tips: ["1", "2", "3", "4", "5", "6"] };
    const c = clampCareProfile(cp);
    expect(c.waterIntervalDays).toBe(60);
    expect(c.fertilizeIntervalDays).toBe(7);
    expect(c.mistIntervalDays).toBe(14);
    expect(c.winterWaterMultiplier).toBe(3);
    expect(c.lightLuxMin).toBe(50);
    expect(c.lightLuxMax).toBe(90000);
    expect(c.tips).toHaveLength(5);
  });
});

describe("diagnose post-processing", () => {
  it("sorts issues, caps at 4, and re-maps primaryIssueIndex", () => {
    const f = structuredClone(DIAGNOSE_FIXTURE.en);
    const base = f.issues[0]!;
    f.issues = [0.2, 0.9, 0.4, 0.1, 0.6].map((c, i) => ({ ...base, name: `i${i}`, confidence: c }));
    f.primaryIssueIndex = 1; // the 0.9 one
    const r = processDiagnose(f, "en");
    expect(r.issues.map((i) => i.name)).toEqual(["i1", "i4", "i2", "i0"]);
    expect(r.primaryIssueIndex).toBe(0);
    f.primaryIssueIndex = 2; // 0.4, now at index 2
    expect(processDiagnose(f, "en").primaryIssueIndex).toBe(2);
    f.primaryIssueIndex = 3; // 0.1 -> dropped by the cap, falls back to 0
    expect(processDiagnose(f, "en").primaryIssueIndex).toBe(0);
    f.primaryIssueIndex = 99;
    expect(processDiagnose(f, "en").primaryIssueIndex).toBe(0);
  });
  it("renumbers and clamps steps", () => {
    const f = structuredClone(DIAGNOSE_FIXTURE.en);
    f.treatmentPlan!.steps = f.treatmentPlan!.steps.map((s, i) => ({ ...s, order: 10 - i, dayOffset: 500, repeatEveryDays: 0, occurrences: 99 }));
    const r = processDiagnose(f, "en");
    expect(r.treatmentPlan!.steps.map((s) => s.order)).toEqual([1, 2, 3, 4]);
    expect(r.treatmentPlan!.steps[0]).toMatchObject({ dayOffset: 90, repeatEveryDays: 1, occurrences: 12 });
    expect(r.treatmentPlan!.steps[0]!.title).toBe(DIAGNOSE_FIXTURE.en.treatmentPlan!.steps[3]!.title); // sorted by order
  });
  it("healthy requires no issue >= 0.5", () => {
    const f = structuredClone(DIAGNOSE_FIXTURE.en);
    f.overallHealth = "healthy";
    expect(processDiagnose(f, "en").status).toBe("confident");
    f.issues = f.issues.map((i) => ({ ...i, confidence: 0.2 }));
    const r = processDiagnose(f, "en");
    expect(r.status).toBe("healthy");
    expect(r.treatmentPlan).toBeNull();
  });
  it("uncertain forces another photo", () => {
    const f = structuredClone(DIAGNOSE_FIXTURE.en);
    f.issues[0]!.confidence = 0.3;
    const r = processDiagnose(f, "en");
    expect(r.status).toBe("uncertain");
    expect(r.needsAnotherPhoto).toBe(true);
    expect(r.photoTip).toBeTruthy();
  });
});

describe("toxicity post-processing", () => {
  it("uncertain + non_toxic -> unknown", () => {
    const f = structuredClone(TOXICITY_FIXTURE.en);
    f.identifiedPlant!.confidence = 0.2;
    f.overallRisk = "non_toxic";
    f.groups[0]!.risk = "non_toxic";
    const r = processToxicity(f, "en");
    expect(r.status).toBe("uncertain");
    expect(r.overallRisk).toBe("unknown");
    expect(r.groups[0]!.risk).toBe("unknown");
    expect(r.groups[1]!.risk).toBe("moderate");
  });
  it("confident non_toxic is kept", () => {
    const f = structuredClone(TOXICITY_FIXTURE.en);
    f.overallRisk = "non_toxic";
    expect(processToxicity(f, "en").overallRisk).toBe("non_toxic");
  });
  it("fills missing cats/dogs/children with unknown and appends contacts", () => {
    const f = structuredClone(TOXICITY_FIXTURE.en);
    f.groups = [];
    const r = processToxicity(f, "es");
    expect(r.groups.map((g) => g.group)).toEqual(["cats", "dogs", "children"]);
    expect(r.groups.every((g) => g.risk === "unknown")).toBe(true);
    expect(r.emergencyContacts.length).toBeGreaterThanOrEqual(1);
  });
});

describe("misc post-processing", () => {
  it("weed: usefulness requires confidence >= 0.75", () => {
    const f = structuredClone(WEED_FIXTURE.en);
    f.confidence = 0.6;
    expect(processWeed(f).usefulness).toBeNull();
    f.confidence = 2;
    expect(processWeed(f)).toMatchObject({ confidence: 1, status: "confident" });
  });
  it("water: clamps checkAgainInDays", () => {
    const base = { visibleSubject: "soil", needsWater: "soon", confidence: 0.6, soilMoisture: "dry", signs: [] as string[], recommendation: "x", waterAmountHint: null, overwateringWarning: null } as const;
    expect(processWaterCheck({ ...base, checkAgainInDays: 90 }).checkAgainInDays).toBe(21);
    expect(processWaterCheck({ ...base, checkAgainInDays: 0 }).checkAgainInDays).toBe(1);
    expect(processWaterCheck({ ...base, checkAgainInDays: null }).checkAgainInDays).toBeNull();
    expect(processWaterCheck({ ...base, checkAgainInDays: null }).status).toBe("likely");
  });
  it("daily note truncates to 280 chars", () => {
    const r = processDailyNote({ note: "word ".repeat(100), mood: "happy", tip: null });
    expect(r.note.length).toBeLessThanOrEqual(280);
  });
});
