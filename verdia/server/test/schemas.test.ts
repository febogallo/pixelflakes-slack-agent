import { describe, expect, it } from "vitest";
import {
  ALL_JSON_SCHEMAS, CarePlanOutputZ, DailyNoteOutputZ, DiagnoseOutputZ, IdentifyOutputZ, SearchOutputZ,
  ToxicityOutputZ, WaterCheckOutputZ, WeedOutputZ, PROPOSE_CARE_LOG_TOOL,
} from "../src/schemas/outputs.js";
import {
  carePlanFixture, DAILY_NOTE_FIXTURE, DIAGNOSE_FIXTURE, IDENTIFY_FIXTURE, SEARCH_FIXTURE, TOXICITY_FIXTURE,
  WATER_CHECK_FIXTURE, WEED_FIXTURE,
} from "../src/mock/fixtures.js";

const FORBIDDEN = ["minimum", "maximum", "minLength", "maxLength", "pattern", "format", "exclusiveMinimum", "exclusiveMaximum", "minItems", "maxItems"];

function walk(node: unknown, path: string, visit: (n: Record<string, any>, p: string) => void) {
  if (Array.isArray(node)) return node.forEach((n, i) => walk(n, `${path}[${i}]`, visit));
  if (node && typeof node === "object") {
    visit(node as Record<string, any>, path);
    for (const [k, v] of Object.entries(node)) walk(v, `${path}.${k}`, visit);
  }
}

describe("JSON schemas obey structured-output rules", () => {
  for (const [name, schema] of Object.entries(ALL_JSON_SCHEMAS)) {
    it(`${name}: objects are closed and fully required, no numeric/string constraints`, () => {
      let objects = 0;
      walk(schema, name, (n, p) => {
        if (n.type === "object" && n.properties) {
          objects++;
          expect(n.additionalProperties, `${p} additionalProperties`).toBe(false);
          expect([...n.required].sort(), `${p} required`).toEqual(Object.keys(n.properties).sort());
        }
        for (const k of FORBIDDEN) expect(n, `${p} has forbidden key ${k}`).not.toHaveProperty(k);
      });
      expect(objects).toBeGreaterThan(0);
    });
  }

  it("strict chat tool is well-formed", () => {
    expect(PROPOSE_CARE_LOG_TOOL.name).toBe("propose_care_log");
    expect(PROPOSE_CARE_LOG_TOOL.strict).toBe(true);
  });
});

describe("mock fixtures pass their zod output schemas", () => {
  for (const locale of ["en", "es"] as const) {
    it(`fixtures (${locale})`, () => {
      IdentifyOutputZ.parse(IDENTIFY_FIXTURE[locale]);
      DiagnoseOutputZ.parse(DIAGNOSE_FIXTURE[locale]);
      WeedOutputZ.parse(WEED_FIXTURE[locale]);
      WaterCheckOutputZ.parse(WATER_CHECK_FIXTURE[locale]);
      ToxicityOutputZ.parse(TOXICITY_FIXTURE[locale]);
      CarePlanOutputZ.parse(carePlanFixture(locale, "Ficus"));
      SearchOutputZ.parse(SEARCH_FIXTURE[locale]);
      DailyNoteOutputZ.parse(DAILY_NOTE_FIXTURE[locale]);
    });
  }

  it("fixture keys match the JSON schema property names", () => {
    const check = (schema: any, value: any, p: string) => {
      expect(Object.keys(value).sort(), p).toEqual(Object.keys(schema.properties).sort());
    };
    check(ALL_JSON_SCHEMAS.IDENTIFY_OUTPUT, IDENTIFY_FIXTURE.en, "identify");
    check(ALL_JSON_SCHEMAS.DIAGNOSE_OUTPUT, DIAGNOSE_FIXTURE.en, "diagnose");
    check(ALL_JSON_SCHEMAS.WEED_OUTPUT, WEED_FIXTURE.en, "weed");
    check(ALL_JSON_SCHEMAS.WATER_CHECK_OUTPUT, WATER_CHECK_FIXTURE.en, "water");
    check(ALL_JSON_SCHEMAS.TOXICITY_OUTPUT, TOXICITY_FIXTURE.en, "toxicity");
    check(ALL_JSON_SCHEMAS.CARE_PLAN_OUTPUT, carePlanFixture("en", "x"), "care");
    check(ALL_JSON_SCHEMAS.SEARCH_OUTPUT, SEARCH_FIXTURE.en, "search");
    check(ALL_JSON_SCHEMAS.DAILY_NOTE_OUTPUT, DAILY_NOTE_FIXTURE.en, "note");
    check(ALL_JSON_SCHEMAS.CARE_PROFILE, IDENTIFY_FIXTURE.en.careProfile, "careProfile");
  });

  it("identify fixture matches the spec (0.93, two alternatives)", () => {
    const f = IDENTIFY_FIXTURE.en;
    expect(f.top?.confidence).toBe(0.93);
    expect(f.alternatives.map((a) => [a.scientificName, a.confidence])).toEqual([
      ["Rhaphidophora tetrasperma", 0.04],
      ["Epipremnum pinnatum", 0.02],
    ]);
  });
});
