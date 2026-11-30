import { describe, expect, it } from "vitest";
import { adjustedInterval, PAUSE_DORMANCY, recompute, type IntervalResult } from "../domain/care/engine";
import { addDays } from "../domain/dates";
import { seasonOf, firstDayOfSpring } from "../domain/care/season";
import { ctx, makeGarden, makePlant, makeTask, makeWeather } from "./helpers";

const SUMMER = "2026-07-15";
const WINTER = "2026-01-15";

function interval(r: IntervalResult | typeof PAUSE_DORMANCY): number | null {
  if (r === PAUSE_DORMANCY) throw new Error("paused");
  return r.interval;
}

describe("seasons", () => {
  it("maps months by hemisphere", () => {
    expect(seasonOf("2026-07-15", "north")).toBe("summer");
    expect(seasonOf("2026-07-15", "south")).toBe("winter");
    expect(seasonOf("2026-01-15", "south")).toBe("summer");
    expect(seasonOf("2026-04-01", "north")).toBe("spring");
    expect(seasonOf("2026-10-01", "north")).toBe("autumn");
    expect(seasonOf("2026-12-01", "north")).toBe("winter");
  });
  it("first day of spring", () => {
    expect(firstDayOfSpring("2026-01-15", "north")).toBe("2026-03-01");
    expect(firstDayOfSpring("2026-12-15", "north")).toBe("2027-03-01");
    expect(firstDayOfSpring("2026-07-15", "south")).toBe("2026-09-01");
  });
});

describe("water interval (SPEC 10.2)", () => {
  const garden = makeGarden("indoor_room");
  const water = makeTask("water", 7, SUMMER);

  it("base 7, plastic, summer, indoor -> 6", () => {
    expect(interval(adjustedInterval(water, ctx(makePlant(), garden, SUMMER)))).toBe(6);
  });
  it("terracotta + summer -> 5", () => {
    const p = makePlant({ pot: { type: "terracotta", sizeCm: null, hasDrainage: true } });
    expect(interval(adjustedInterval(water, ctx(p, garden, SUMMER)))).toBe(5);
  });
  it("winter multiplier 1.5 -> 11 (10.5 rounds up)", () => {
    const p = makePlant({}, { winterWaterMultiplier: 1.5 });
    const t = makeTask("water", 7, WINTER);
    expect(interval(adjustedInterval(t, ctx(p, garden, WINTER)))).toBe(11);
  });
  it("records the adjustments that were applied", () => {
    const r = adjustedInterval(water, ctx(makePlant(), garden, SUMMER)) as IntervalResult;
    expect(r.adjustments.map((a) => a.factor)).toEqual(["season"]);
    expect(r.adjustments[0].multiplier).toBe(0.85);
    expect(r.adjustments[0].reasonKey.startsWith("care.reason.")).toBe(true);
  });
  it("pot size, drainage and light factors", () => {
    const p = makePlant(
      { pot: { type: "plastic", sizeCm: 10, hasDrainage: false }, placement: { lightBand: "direct", lightLux: null, nearWindow: true } },
      { light: "medium" },
    );
    // 10 * 0.85(summer) * 0.85(small) * 1.15(no drainage) * 0.9(brighter than needed)
    const t = makeTask("water", 10, SUMMER);
    expect(interval(adjustedInterval(t, ctx(p, garden, SUMMER)))).toBe(Math.round(10 * 0.85 * 0.85 * 1.15 * 0.9));
  });
  it("balcony with 36C heat applies x0.6", () => {
    const g = makeGarden("balcony");
    const w = makeWeather(SUMMER, [{ tMaxC: 36 }, { tMaxC: 34 }, { tMaxC: 33 }]);
    const r = adjustedInterval(water, ctx(makePlant(), g, SUMMER, { weather: w })) as IntervalResult;
    const heat = r.adjustments.find((a) => a.factor === "heat");
    expect(heat?.multiplier).toBe(0.6);
    expect(r.interval).toBe(Math.round(7 * 0.85 * 0.6));
  });
  it("dry air shortens the interval for outdoor gardens", () => {
    const g = makeGarden("outdoor_garden");
    const w = makeWeather(SUMMER, [{ humidityMean: 25 }, { humidityMean: 25 }, { humidityMean: 25 }]);
    const r = adjustedInterval(makeTask("water", 10, SUMMER), ctx(makePlant(), g, SUMMER, { weather: w })) as IntervalResult;
    expect(r.adjustments.find((a) => a.factor === "humidity")?.multiplier).toBe(0.8);
  });
  it("indoor ignores weather", () => {
    const w = makeWeather(SUMMER, [{ tMaxC: 40 }, { tMaxC: 40 }, { tMaxC: 40 }]);
    expect(interval(adjustedInterval(water, ctx(makePlant(), garden, SUMMER, { weather: w })))).toBe(6);
  });
  it("ignores weather older than 12 hours", () => {
    const g = makeGarden("balcony");
    const old = makeWeather(SUMMER, [{ tMaxC: 40 }, { tMaxC: 40 }, { tMaxC: 40 }], Date.now() - 13 * 3600_000);
    expect(interval(adjustedInterval(water, ctx(makePlant(), g, SUMMER, { weather: old })))).toBe(6);
  });
  it("clamps to [0.4x, 2.5x] of the base", () => {
    // upper clamp: winter x3.0, self-watering x1.6
    const p = makePlant({ pot: { type: "self_watering", sizeCm: null, hasDrainage: true } }, { winterWaterMultiplier: 3 });
    expect(interval(adjustedInterval(makeTask("water", 10, WINTER), ctx(p, garden, WINTER)))).toBe(25);
    // lower clamp: fabric, small, hot balcony, brighter placement
    const q = makePlant(
      { pot: { type: "fabric", sizeCm: 8, hasDrainage: true }, placement: { lightBand: "direct", lightLux: null, nearWindow: true } },
      { light: "medium" },
    );
    const g = makeGarden("balcony");
    const w = makeWeather(SUMMER, [{ tMaxC: 38 }, { tMaxC: 38 }, { tMaxC: 38 }]);
    expect(interval(adjustedInterval(makeTask("water", 10, SUMMER), ctx(q, g, SUMMER, { weather: w })))).toBe(4);
  });
  it("user interval replaces base for water and is still adjusted", () => {
    const t = makeTask("water", 7, SUMMER, { userIntervalDays: 10 });
    expect(interval(adjustedInterval(t, ctx(makePlant(), garden, SUMMER)))).toBe(9); // 10 * 0.85 = 8.5 -> 9
  });
  it("user interval on other types is used as-is", () => {
    const t = makeTask("rotate", 14, SUMMER, { userIntervalDays: 20 });
    expect(interval(adjustedInterval(t, ctx(makePlant(), garden, SUMMER)))).toBe(20);
  });
  it("never adjusts prune, repot or treatment tasks", () => {
    for (const type of ["prune", "repot"] as const) {
      expect(interval(adjustedInterval(makeTask(type, 60, WINTER), ctx(makePlant(), garden, WINTER)))).toBe(60);
    }
    const tr = makeTask("treatment", 3, WINTER, { origin: "treatment" });
    expect(interval(adjustedInterval(tr, ctx(makePlant(), garden, WINTER)))).toBe(3);
  });
  it("one-off tasks have a null interval", () => {
    expect(interval(adjustedInterval(makeTask("treatment", null, SUMMER, { origin: "treatment" }), ctx(makePlant(), garden, SUMMER)))).toBeNull();
  });
});

describe("rain shift (SPEC 7.6)", () => {
  const today = SUMMER;
  const tomorrow = addDays(today, 1);
  const rainy = makeWeather(today, [{}, { precipMm: 8 }]);

  it("postpones an outdoor uncovered water task due tomorrow", () => {
    const g = makeGarden("outdoor_garden");
    const t = makeTask("water", 7, tomorrow);
    const r = recompute(t, ctx(makePlant(), g, today, { weather: rainy }));
    const i = r.intervalDays as number;
    expect(r.nextDue).toBe(addDays(tomorrow, Math.max(2, Math.round(i * 0.5))));
    const rain = r.adjustments.find((a) => a.factor === "rain");
    expect(rain?.shiftDays).toBeGreaterThan(0);
    expect(rain?.reasonKey).toBe("care.reason.rainForecast");
  });
  it("does not postpone on a covered balcony", () => {
    const g = makeGarden("balcony", true);
    const t = makeTask("water", 7, tomorrow);
    const r = recompute(t, ctx(makePlant(), g, today, { weather: rainy }));
    expect(r.nextDue).toBe(tomorrow);
    expect(r.adjustments.some((a) => a.factor === "rain")).toBe(false);
  });
  it("does not postpone indoors", () => {
    const r = recompute(makeTask("water", 7, tomorrow), ctx(makePlant(), makeGarden("indoor_room"), today, { weather: rainy }));
    expect(r.nextDue).toBe(tomorrow);
  });
  it("is stable across repeated runs (shift does not accumulate)", () => {
    const g = makeGarden("outdoor_garden");
    const c = ctx(makePlant(), g, today, { weather: rainy });
    const once = recompute(makeTask("water", 7, tomorrow), c);
    const twice = recompute(once, c);
    expect(twice.nextDue).toBe(once.nextDue);
  });
  it("undoes the shift when the rain forecast goes away", () => {
    const g = makeGarden("outdoor_garden");
    const shifted = recompute(makeTask("water", 7, tomorrow), ctx(makePlant(), g, today, { weather: rainy }));
    const dry = recompute(shifted, ctx(makePlant(), g, today, { weather: makeWeather(today) }));
    expect(dry.nextDue).toBe(tomorrow);
  });
  it("light drizzle below the threshold does nothing", () => {
    const g = makeGarden("outdoor_garden");
    const w = makeWeather(today, [{}, { precipMm: 2.5, precipProb: 40 }]);
    expect(recompute(makeTask("water", 7, tomorrow), ctx(makePlant(), g, today, { weather: w })).nextDue).toBe(tomorrow);
  });
  it("2 mm with 70% probability counts as rain", () => {
    const g = makeGarden("outdoor_garden");
    const w = makeWeather(today, [{}, { precipMm: 2, precipProb: 70 }]);
    expect(recompute(makeTask("water", 7, tomorrow), ctx(makePlant(), g, today, { weather: w })).nextDue > tomorrow).toBe(true);
  });
});

describe("dormancy and hemispheres", () => {
  const garden = makeGarden("indoor_room");
  it("fertilize in winter without fertilizeInWinter pauses until spring", () => {
    const t = makeTask("fertilize", 30, "2026-01-20");
    const r = recompute(t, ctx(makePlant({}, { fertilizeInWinter: false }), garden, WINTER));
    expect(r.status).toBe("paused");
    expect(r.pausedReason).toBe("dormancy");
    expect(r.nextDue).toBe("2026-03-01");
    expect(r.adjustments[0].factor).toBe("dormancy");
  });
  it("keeps fertilizing in winter when the species wants it", () => {
    const t = makeTask("fertilize", 30, "2026-01-20");
    const r = recompute(t, ctx(makePlant({}, { fertilizeInWinter: true }), garden, WINTER));
    expect(r.status).toBe("active");
    expect(r.intervalDays).toBe(60);
  });
  it("southern hemisphere in July is winter", () => {
    const t = makeTask("fertilize", 30, "2026-07-20");
    const r = recompute(t, ctx(makePlant(), garden, SUMMER, { hemisphere: "south" }));
    expect(r.pausedReason).toBe("dormancy");
    expect(r.nextDue).toBe("2026-09-01");
  });
  it("resumes on the first day outside dormancy with nextDue = today", () => {
    const paused = makeTask("fertilize", 30, "2026-03-01", { status: "paused", pausedReason: "dormancy" });
    const r = recompute(paused, ctx(makePlant(), garden, "2026-03-01"));
    expect(r.status).toBe("active");
    expect(r.pausedReason).toBeNull();
    expect(r.nextDue).toBe("2026-03-01");
  });
  it("user-paused tasks are left alone", () => {
    const t = makeTask("water", 7, "2026-07-15", { status: "paused", pausedReason: "user" });
    expect(recompute(t, ctx(makePlant(), garden, SUMMER))).toBe(t);
  });
  it("mist gets x0.8 on indoor winter days", () => {
    const t = makeTask("mist", 5, WINTER);
    expect(interval(adjustedInterval(t, ctx(makePlant(), garden, WINTER)))).toBe(4);
  });
});

describe("recompute anchoring", () => {
  it("done tasks anchor to lastDoneAt + interval", () => {
    const g = makeGarden("indoor_room");
    const t = makeTask("water", 7, "2026-07-10", { lastDoneAt: new Date(2026, 6, 12, 12).toISOString() });
    expect(recompute(t, ctx(makePlant(), g, SUMMER)).nextDue).toBe("2026-07-18"); // 12th + 6
  });
  it("keeps an explicit skip shift that is later than the computed date", () => {
    const g = makeGarden("indoor_room");
    const t = makeTask("water", 7, "2026-07-20", {
      lastDoneAt: new Date(2026, 6, 1, 12).toISOString(),
      adjustments: [{ factor: "user_override", multiplier: null, shiftDays: 3, reasonKey: "care.reason.skipped" }],
    });
    const r = recompute(t, ctx(makePlant(), g, SUMMER));
    expect(r.nextDue).toBe("2026-07-20");
    expect(r.adjustments.some((a) => a.reasonKey === "care.reason.skipped")).toBe(true);
  });
});
