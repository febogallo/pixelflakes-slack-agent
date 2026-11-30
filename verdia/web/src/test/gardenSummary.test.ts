import { describe, expect, it } from "vitest";
import { buildGardenSummary, MAX_SUMMARY_BYTES, MAX_SUMMARY_PLANTS, type SummaryInput } from "../domain/gardenSummary";
import { makeGarden, makePlant, makeTask, makeWeather } from "./helpers";
import { addDays } from "../domain/dates";
import type { CareLog } from "../domain/types";

const TODAY = "2026-11-30";

function base(over: Partial<SummaryInput> = {}): SummaryInput {
  return {
    gardens: [makeGarden()],
    plants: [makePlant()],
    tasks: [],
    logs: [],
    diagnoses: [],
    plans: [],
    weather: null,
    locationLabel: null,
    premium: false,
    today: TODAY,
    ...over,
  };
}

function log(plantId: string, forDate: string): CareLog {
  return { id: "l" + forDate, plantId, taskId: null, type: "water", action: "done", at: `${forDate}T10:00:00.000Z`, forDate, note: null, source: "user", photoId: null };
}

describe("buildGardenSummary", () => {
  it("caps plants at 60 and keeps the JSON under 8 KB", () => {
    const plants = Array.from({ length: 90 }, (_, i) =>
      makePlant({ id: "p" + i, nickname: "Plant " + i, createdAt: `2026-01-01T00:00:${String(i % 60).padStart(2, "0")}.000Z` }),
    );
    const s = buildGardenSummary(base({ plants }));
    expect(s.plants.length).toBeLessThanOrEqual(MAX_SUMMARY_PLANTS);
    expect(JSON.stringify(s).length).toBeLessThanOrEqual(MAX_SUMMARY_BYTES);
  });

  it("shrinks further when plants carry long text", () => {
    const plants = Array.from({ length: 60 }, (_, i) => makePlant({ id: "p" + i, nickname: "N".repeat(40), commonName: "C".repeat(120) }));
    const s = buildGardenSummary(base({ plants }));
    expect(JSON.stringify(s).length).toBeLessThanOrEqual(MAX_SUMMARY_BYTES);
    expect(s.plants.length).toBeGreaterThan(0);
  });

  it("respects the server's per-field limits (gardens <= 30, long strings clipped)", () => {
    const gardens = Array.from({ length: 35 }, (_, i) => ({ ...makeGarden(), id: "g" + i, name: "G".repeat(200) }));
    const s = buildGardenSummary(base({ gardens, plants: [makePlant({ nickname: "N".repeat(300), commonName: "C".repeat(400) })], locationLabel: "L".repeat(300) }));
    expect(s.gardens).toHaveLength(30);
    expect(s.gardens[0]!.name.length).toBeLessThanOrEqual(80);
    expect(s.plants[0]!.nickname.length).toBeLessThanOrEqual(80);
    expect(s.plants[0]!.commonName.length).toBeLessThanOrEqual(160);
    expect(s.location!.length).toBeLessThanOrEqual(120);
  });

  it("contains no coordinates, only the location label", () => {
    const s = buildGardenSummary(base({ locationLabel: "Madrid, Spain" }));
    expect(s.location).toBe("Madrid, Spain");
    expect(JSON.stringify(s)).not.toMatch(/"(lat|lon|latitude|longitude)"/);
  });

  it("limits dueTasks to overdue plus the next 7 days, active only", () => {
    const tasks = [
      makeTask("water", 7, addDays(TODAY, -2), { id: "a" }),
      makeTask("water", 7, addDays(TODAY, 7), { id: "b", type: "mist" }),
      makeTask("fertilize", 30, addDays(TODAY, 8), { id: "c" }),
      makeTask("prune", 30, addDays(TODAY, 1), { id: "d", status: "paused" }),
    ];
    const s = buildGardenSummary(base({ tasks }));
    const due = s.plants[0].dueTasks;
    expect(due.map((d) => d.type).sort()).toEqual(["mist", "water"]);
    expect(due.every((d) => d.nextDue <= addDays(TODAY, 7))).toBe(true);
  });

  it("reports the most recent watering, plant counts, archived plants excluded and weather", () => {
    const archived = makePlant({ id: "gone", archivedAt: "2026-02-01T00:00:00.000Z" });
    const s = buildGardenSummary(
      base({ plants: [makePlant(), archived], logs: [log("p1", "2026-11-20"), log("p1", "2026-11-27")], weather: makeWeather(TODAY, [{ tMaxC: 25.4, precipMm: 1.26 }]), premium: true }),
    );
    expect(s.plants).toHaveLength(1);
    expect(s.plants[0].lastWatered).toBe("2026-11-27");
    expect(s.gardens[0].plantCount).toBe(1);
    expect(s.weatherToday).toEqual({ tMaxC: 25, tMinC: 12, precipMm: 1.3, description: "sunny" });
    expect(s.premium).toBe(true);
  });
});
