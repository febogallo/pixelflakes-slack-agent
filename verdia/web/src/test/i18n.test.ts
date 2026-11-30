import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import en from "../i18n/en.json";
import es from "../i18n/es.json";

function flatten(o: unknown, prefix = "", out: string[] = []): string[] {
  if (o && typeof o === "object") {
    for (const [k, v] of Object.entries(o)) flatten(v, prefix ? `${prefix}.${k}` : k, out);
  } else out.push(prefix);
  return out;
}
const strip = (k: string) => k.replace(/_(one|other|many|zero|two|few)$/, "");

function walk(dir: string, files: string[] = []): string[] {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) {
      if (f !== "test") walk(p, files);
    } else if (/\.(tsx?)$/.test(f)) files.push(p);
  }
  return files;
}

describe("i18n", () => {
  const enKeys = flatten(en).sort();
  const esKeys = flatten(es).sort();
  it("en and es have identical key sets", () => {
    expect(esKeys).toEqual(enKeys);
  });
  it("has no empty strings", () => {
    const empties = (o: unknown, p = ""): string[] =>
      typeof o === "string" ? (o.trim() ? [] : [p]) : Object.entries(o as object).flatMap(([k, v]) => empties(v, p ? `${p}.${k}` : k));
    expect(empties(en)).toEqual([]);
    expect(empties(es)).toEqual([]);
  });
  it("every literal t('key') used in the source exists", () => {
    const known = new Set(enKeys.map(strip));
    const missing = new Set<string>();
    for (const file of walk(join(__dirname, ".."))) {
      const src = readFileSync(file, "utf8");
      for (const m of src.matchAll(/\bt\(\s*"([a-zA-Z0-9_.]+)"/g)) if (!known.has(m[1])) missing.add(`${m[1]} (${file.split("/src/")[1]})`);
    }
    expect([...missing]).toEqual([]);
  });
  it("covers dynamic key families", () => {
    const known = new Set(enKeys.map(strip));
    const families: Record<string, string[]> = {
      "care.type": ["water", "fertilize", "mist", "prune", "rotate", "repot", "treatment"],
      "health": ["thriving", "ok", "needs_attention", "sick", "recovering"],
      "light": ["low", "medium", "bright_indirect", "direct"],
      "garden.type": ["indoor_room", "office", "greenhouse", "balcony", "outdoor_garden"],
      "plant.pot": ["plastic", "terracotta", "ceramic_glazed", "self_watering", "fabric", "hanging_basket", "in_ground"],
      "tox": ["non_toxic", "mild", "moderate", "severe", "unknown"],
      "journal.kind": ["note", "photo", "health", "diagnosis", "added", "milestone"],
      "milestones": [],
    };
    for (const [fam, vals] of Object.entries(families)) for (const v of vals) expect(known.has(`${fam}.${v}`), `${fam}.${v}`).toBe(true);
    for (const k of ["first_plant","plants_5","plants_10","plants_25","first_identification","first_diagnosis","first_garden_extra","streak_7","streak_30","care_logs_50","care_logs_200","plant_recovered","plant_anniversary_1m","plant_anniversary_1y","first_journal_photo","first_chat"]) {
      expect(known.has(`milestones.${k}.title`), k).toBe(true);
      expect(known.has(`milestones.${k}.body`), k).toBe(true);
    }
    for (let i = 0; i < 7; i++) expect(known.has(`dailyNote.fallback.${i}`)).toBe(true);
  });
  it("never mentions competitor names", () => {
    const all = JSON.stringify(en) + JSON.stringify(es);
    // Built from fragments so the repo-wide brand grep (SPEC 10.4) does not match this test itself.
    const banned = new RegExp(["blo" + "om", "\\bp" + "ip\\b"].join("|"), "i");
    expect(banned.test(all)).toBe(false);
    expect(banned.test("Hello Bl" + "oom")).toBe(true);
  });
});
