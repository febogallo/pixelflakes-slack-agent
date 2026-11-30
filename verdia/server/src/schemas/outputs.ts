import { z } from "zod";

// =====================================================================================
// JSON schemas (structured outputs). Rules: additionalProperties:false everywhere,
// required === all properties, no minimum/maximum/minLength/maxLength/pattern/format.
// =====================================================================================

const TOX_ENUM = ["non_toxic", "mild", "moderate", "severe", "unknown"];
const nullable = (s: object) => ({ anyOf: [s, { type: "null" }] });

export const CARE_PROFILE = {
  type: "object",
  additionalProperties: false,
  required: ["light", "lightLuxMin", "lightLuxMax", "waterIntervalDays", "waterNotes", "fertilizeIntervalDays", "mistIntervalDays", "pruneIntervalDays", "rotateIntervalDays", "repotIntervalMonths", "winterWaterMultiplier", "fertilizeInWinter", "humidity", "tempMinC", "tempMaxC", "soil", "difficulty", "growthRate", "tips"],
  properties: {
    light: { type: "string", enum: ["low", "medium", "bright_indirect", "direct"] },
    lightLuxMin: { type: "integer" },
    lightLuxMax: { type: "integer" },
    waterIntervalDays: { type: "integer" },
    waterNotes: { type: "string" },
    fertilizeIntervalDays: { type: ["integer", "null"] },
    mistIntervalDays: { type: ["integer", "null"] },
    pruneIntervalDays: { type: ["integer", "null"] },
    rotateIntervalDays: { type: ["integer", "null"] },
    repotIntervalMonths: { type: ["integer", "null"] },
    winterWaterMultiplier: { type: "number" },
    fertilizeInWinter: { type: "boolean" },
    humidity: { type: "string", enum: ["low", "medium", "high"] },
    tempMinC: { type: "number" },
    tempMaxC: { type: "number" },
    soil: { type: "string" },
    difficulty: { type: "string", enum: ["easy", "moderate", "hard"] },
    growthRate: { type: "string", enum: ["slow", "medium", "fast"] },
    tips: { type: "array", items: { type: "string" } },
  },
} as const;

export const TOX_SUMMARY = {
  type: "object",
  additionalProperties: false,
  required: ["cats", "dogs", "children", "note"],
  properties: {
    cats: { type: "string", enum: TOX_ENUM },
    dogs: { type: "string", enum: TOX_ENUM },
    children: { type: "string", enum: TOX_ENUM },
    note: { type: "string" },
  },
} as const;

export const IDENTIFY_OUTPUT = {
  type: "object",
  additionalProperties: false,
  required: ["isPlant", "imageQuality", "top", "alternatives", "careProfile", "toxicity", "funFact", "needsAnotherPhoto", "photoTip"],
  properties: {
    isPlant: { type: "boolean" },
    imageQuality: { type: "string", enum: ["good", "blurry", "too_dark", "too_far", "multiple_plants", "partial"] },
    top: nullable({
      type: "object",
      additionalProperties: false,
      required: ["scientificName", "commonNames", "family", "confidence", "reasoning"],
      properties: {
        scientificName: { type: "string" },
        commonNames: { type: "array", items: { type: "string" } },
        family: { type: "string" },
        confidence: { type: "number" },
        reasoning: { type: "string" },
      },
    }),
    alternatives: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["scientificName", "commonName", "confidence", "distinguishingFeature"],
        properties: {
          scientificName: { type: "string" },
          commonName: { type: "string" },
          confidence: { type: "number" },
          distinguishingFeature: { type: "string" },
        },
      },
    },
    careProfile: nullable(CARE_PROFILE),
    toxicity: nullable(TOX_SUMMARY),
    funFact: { type: ["string", "null"] },
    needsAnotherPhoto: { type: "boolean" },
    photoTip: { type: ["string", "null"] },
  },
} as const;

export const DIAGNOSE_OUTPUT = {
  type: "object",
  additionalProperties: false,
  required: ["isPlant", "plantGuess", "overallHealth", "issues", "primaryIssueIndex", "treatmentPlan", "needsAnotherPhoto", "photoTip"],
  properties: {
    isPlant: { type: "boolean" },
    plantGuess: nullable({
      type: "object",
      additionalProperties: false,
      required: ["scientificName", "commonName"],
      properties: { scientificName: { type: "string" }, commonName: { type: "string" } },
    }),
    overallHealth: { type: "string", enum: ["healthy", "minor_issues", "sick", "critical"] },
    issues: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "category", "confidence", "severity", "evidence", "causes"],
        properties: {
          name: { type: "string" },
          category: { type: "string", enum: ["fungal", "bacterial", "viral", "pest", "nutrient", "watering", "light", "temperature", "physical", "other"] },
          confidence: { type: "number" },
          severity: { type: "string", enum: ["low", "medium", "high"] },
          evidence: { type: "string" },
          causes: { type: "array", items: { type: "string" } },
        },
      },
    },
    primaryIssueIndex: { type: ["integer", "null"] },
    treatmentPlan: nullable({
      type: "object",
      additionalProperties: false,
      required: ["summary", "steps", "prevention", "recoveryWeeks", "whenToSeekExpert"],
      properties: {
        summary: { type: "string" },
        steps: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: ["order", "title", "instructions", "dayOffset", "repeatEveryDays", "occurrences", "careType"],
            properties: {
              order: { type: "integer" },
              title: { type: "string" },
              instructions: { type: "string" },
              dayOffset: { type: "integer" },
              repeatEveryDays: { type: ["integer", "null"] },
              occurrences: { type: "integer" },
              careType: { type: "string", enum: ["treatment", "water", "prune", "repot", "mist", "fertilize", "rotate"] },
            },
          },
        },
        prevention: { type: "array", items: { type: "string" } },
        recoveryWeeks: { type: ["integer", "null"] },
        whenToSeekExpert: { type: "string" },
      },
    }),
    needsAnotherPhoto: { type: "boolean" },
    photoTip: { type: ["string", "null"] },
  },
} as const;

export const WEED_OUTPUT = {
  type: "object",
  additionalProperties: false,
  required: ["isPlant", "classification", "scientificName", "commonName", "confidence", "invasiveness", "pollinatorValue", "recommendation", "removalMethod", "usefulness", "toxicityWarning", "regionNote", "reasoning"],
  properties: {
    isPlant: { type: "boolean" },
    classification: { type: "string", enum: ["weed", "wildflower", "cultivated", "uncertain"] },
    scientificName: { type: ["string", "null"] },
    commonName: { type: ["string", "null"] },
    confidence: { type: "number" },
    invasiveness: { type: "string", enum: ["none", "low", "medium", "high", "unknown"] },
    pollinatorValue: { type: "string", enum: ["none", "low", "medium", "high", "unknown"] },
    recommendation: { type: "string", enum: ["keep", "remove", "monitor"] },
    removalMethod: { type: ["string", "null"] },
    usefulness: { type: ["string", "null"] },
    toxicityWarning: { type: ["string", "null"] },
    regionNote: { type: ["string", "null"] },
    reasoning: { type: "string" },
  },
} as const;

export const WATER_CHECK_OUTPUT = {
  type: "object",
  additionalProperties: false,
  required: ["visibleSubject", "needsWater", "confidence", "soilMoisture", "signs", "recommendation", "waterAmountHint", "checkAgainInDays", "overwateringWarning"],
  properties: {
    visibleSubject: { type: "string", enum: ["soil", "plant", "both", "unclear"] },
    needsWater: { type: "string", enum: ["now", "soon", "not_yet", "overwatered", "unclear"] },
    confidence: { type: "number" },
    soilMoisture: { type: "string", enum: ["dry", "slightly_moist", "moist", "wet", "unknown"] },
    signs: { type: "array", items: { type: "string" } },
    recommendation: { type: "string" },
    waterAmountHint: { type: ["string", "null"] },
    checkAgainInDays: { type: ["integer", "null"] },
    overwateringWarning: { type: ["string", "null"] },
  },
} as const;

export const TOXICITY_OUTPUT = {
  type: "object",
  additionalProperties: false,
  required: ["identifiedPlant", "isPlant", "overallRisk", "groups", "ifIngested", "skinContact", "safeAlternatives"],
  properties: {
    identifiedPlant: nullable({
      type: "object",
      additionalProperties: false,
      required: ["scientificName", "commonName", "confidence"],
      properties: { scientificName: { type: "string" }, commonName: { type: "string" }, confidence: { type: "number" } },
    }),
    isPlant: { type: "boolean" },
    overallRisk: { type: "string", enum: TOX_ENUM },
    groups: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["group", "risk", "toxicParts", "toxicCompounds", "symptoms"],
        properties: {
          group: { type: "string", enum: ["cats", "dogs", "horses", "birds", "small_mammals", "children", "adults"] },
          risk: { type: "string", enum: TOX_ENUM },
          toxicParts: { type: "array", items: { type: "string" } },
          toxicCompounds: { type: "array", items: { type: "string" } },
          symptoms: { type: "array", items: { type: "string" } },
        },
      },
    },
    ifIngested: { type: "string" },
    skinContact: { type: ["string", "null"] },
    safeAlternatives: { type: "array", items: { type: "string" } },
  },
} as const;

export const CARE_PLAN_OUTPUT = {
  type: "object",
  additionalProperties: false,
  required: ["matched", "scientificName", "commonName", "careProfile", "toxicity", "summary"],
  properties: {
    matched: { type: "boolean" },
    scientificName: { type: ["string", "null"] },
    commonName: { type: "string" },
    careProfile: nullable(CARE_PROFILE),
    toxicity: nullable(TOX_SUMMARY),
    summary: { type: "string" },
  },
} as const;

export const SEARCH_OUTPUT = {
  type: "object",
  additionalProperties: false,
  required: ["items"],
  properties: {
    items: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["kind", "title", "subtitle", "scientificName", "summary", "tags"],
        properties: {
          kind: { type: "string", enum: ["species", "care_tip", "disease"] },
          title: { type: "string" },
          subtitle: { type: "string" },
          scientificName: { type: ["string", "null"] },
          summary: { type: "string" },
          tags: { type: "array", items: { type: "string" } },
        },
      },
    },
  },
} as const;

export const DAILY_NOTE_OUTPUT = {
  type: "object",
  additionalProperties: false,
  required: ["note", "mood", "tip"],
  properties: {
    note: { type: "string" },
    mood: { type: "string", enum: ["happy", "thinking", "worried", "celebrating"] },
    tip: { type: ["string", "null"] },
  },
} as const;

export const PROPOSE_CARE_LOG_TOOL = {
  name: "propose_care_log",
  description:
    "Propose logging a care action (e.g. watering) for one of the user's plants. This does NOT save anything: the app shows the user a Confirm button and only saves if they tap it. Use it only when the user says they did (or wants to record) a care action. One call per plant and action. plantId must be an id from the garden context.",
  strict: true,
  input_schema: {
    type: "object",
    additionalProperties: false,
    required: ["plantId", "careType", "date", "note", "summary"],
    properties: {
      plantId: { type: "string", description: "id of the plant from the garden context" },
      careType: { type: "string", enum: ["water", "fertilize", "mist", "prune", "rotate", "repot", "treatment"] },
      date: { type: "string", description: "YYYY-MM-DD local date the care happened (today unless the user said otherwise)" },
      note: { type: ["string", "null"] },
      summary: { type: "string", description: "Short confirmation text in the user's language, e.g. 'Watered Fernando today'" },
    },
  },
} as const;

export const ALL_JSON_SCHEMAS = {
  CARE_PROFILE,
  TOX_SUMMARY,
  IDENTIFY_OUTPUT,
  DIAGNOSE_OUTPUT,
  WEED_OUTPUT,
  WATER_CHECK_OUTPUT,
  TOXICITY_OUTPUT,
  CARE_PLAN_OUTPUT,
  SEARCH_OUTPUT,
  DAILY_NOTE_OUTPUT,
  PROPOSE_CARE_LOG_INPUT: PROPOSE_CARE_LOG_TOOL.input_schema,
} as const;

// =====================================================================================
// zod schemas for model output (validated after JSON.parse). Mirror the JSON schemas.
// =====================================================================================

const ToxLevelZ = z.enum(["non_toxic", "mild", "moderate", "severe", "unknown"]);

export const CareProfileZ = z.object({
  light: z.enum(["low", "medium", "bright_indirect", "direct"]),
  lightLuxMin: z.number(),
  lightLuxMax: z.number(),
  waterIntervalDays: z.number(),
  waterNotes: z.string(),
  fertilizeIntervalDays: z.number().nullable(),
  mistIntervalDays: z.number().nullable(),
  pruneIntervalDays: z.number().nullable(),
  rotateIntervalDays: z.number().nullable(),
  repotIntervalMonths: z.number().nullable(),
  winterWaterMultiplier: z.number(),
  fertilizeInWinter: z.boolean(),
  humidity: z.enum(["low", "medium", "high"]),
  tempMinC: z.number(),
  tempMaxC: z.number(),
  soil: z.string(),
  difficulty: z.enum(["easy", "moderate", "hard"]),
  growthRate: z.enum(["slow", "medium", "fast"]),
  tips: z.array(z.string()),
});

export const ToxSummaryZ = z.object({ cats: ToxLevelZ, dogs: ToxLevelZ, children: ToxLevelZ, note: z.string() });

export const IdentifyOutputZ = z.object({
  isPlant: z.boolean(),
  imageQuality: z.enum(["good", "blurry", "too_dark", "too_far", "multiple_plants", "partial"]),
  top: z
    .object({
      scientificName: z.string(),
      commonNames: z.array(z.string()),
      family: z.string(),
      confidence: z.number(),
      reasoning: z.string(),
    })
    .nullable(),
  alternatives: z.array(
    z.object({ scientificName: z.string(), commonName: z.string(), confidence: z.number(), distinguishingFeature: z.string() }),
  ),
  careProfile: CareProfileZ.nullable(),
  toxicity: ToxSummaryZ.nullable(),
  funFact: z.string().nullable(),
  needsAnotherPhoto: z.boolean(),
  photoTip: z.string().nullable(),
});

export const DiagnoseOutputZ = z.object({
  isPlant: z.boolean(),
  plantGuess: z.object({ scientificName: z.string(), commonName: z.string() }).nullable(),
  overallHealth: z.enum(["healthy", "minor_issues", "sick", "critical"]),
  issues: z.array(
    z.object({
      name: z.string(),
      category: z.enum(["fungal", "bacterial", "viral", "pest", "nutrient", "watering", "light", "temperature", "physical", "other"]),
      confidence: z.number(),
      severity: z.enum(["low", "medium", "high"]),
      evidence: z.string(),
      causes: z.array(z.string()),
    }),
  ),
  primaryIssueIndex: z.number().nullable(),
  treatmentPlan: z
    .object({
      summary: z.string(),
      steps: z.array(
        z.object({
          order: z.number(),
          title: z.string(),
          instructions: z.string(),
          dayOffset: z.number(),
          repeatEveryDays: z.number().nullable(),
          occurrences: z.number(),
          careType: z.enum(["treatment", "water", "prune", "repot", "mist", "fertilize", "rotate"]),
        }),
      ),
      prevention: z.array(z.string()),
      recoveryWeeks: z.number().nullable(),
      whenToSeekExpert: z.string(),
    })
    .nullable(),
  needsAnotherPhoto: z.boolean(),
  photoTip: z.string().nullable(),
});

export const WeedOutputZ = z.object({
  isPlant: z.boolean(),
  classification: z.enum(["weed", "wildflower", "cultivated", "uncertain"]),
  scientificName: z.string().nullable(),
  commonName: z.string().nullable(),
  confidence: z.number(),
  invasiveness: z.enum(["none", "low", "medium", "high", "unknown"]),
  pollinatorValue: z.enum(["none", "low", "medium", "high", "unknown"]),
  recommendation: z.enum(["keep", "remove", "monitor"]),
  removalMethod: z.string().nullable(),
  usefulness: z.string().nullable(),
  toxicityWarning: z.string().nullable(),
  regionNote: z.string().nullable(),
  reasoning: z.string(),
});

export const WaterCheckOutputZ = z.object({
  visibleSubject: z.enum(["soil", "plant", "both", "unclear"]),
  needsWater: z.enum(["now", "soon", "not_yet", "overwatered", "unclear"]),
  confidence: z.number(),
  soilMoisture: z.enum(["dry", "slightly_moist", "moist", "wet", "unknown"]),
  signs: z.array(z.string()),
  recommendation: z.string(),
  waterAmountHint: z.string().nullable(),
  checkAgainInDays: z.number().nullable(),
  overwateringWarning: z.string().nullable(),
});

export const ToxicityOutputZ = z.object({
  identifiedPlant: z.object({ scientificName: z.string(), commonName: z.string(), confidence: z.number() }).nullable(),
  isPlant: z.boolean(),
  overallRisk: ToxLevelZ,
  groups: z.array(
    z.object({
      group: z.enum(["cats", "dogs", "horses", "birds", "small_mammals", "children", "adults"]),
      risk: ToxLevelZ,
      toxicParts: z.array(z.string()),
      toxicCompounds: z.array(z.string()),
      symptoms: z.array(z.string()),
    }),
  ),
  ifIngested: z.string(),
  skinContact: z.string().nullable(),
  safeAlternatives: z.array(z.string()),
});

export const CarePlanOutputZ = z.object({
  matched: z.boolean(),
  scientificName: z.string().nullable(),
  commonName: z.string(),
  careProfile: CareProfileZ.nullable(),
  toxicity: ToxSummaryZ.nullable(),
  summary: z.string(),
});

export const SearchOutputZ = z.object({
  items: z.array(
    z.object({
      kind: z.enum(["species", "care_tip", "disease"]),
      title: z.string(),
      subtitle: z.string(),
      scientificName: z.string().nullable(),
      summary: z.string(),
      tags: z.array(z.string()),
    }),
  ),
});

export const DailyNoteOutputZ = z.object({
  note: z.string(),
  mood: z.enum(["happy", "thinking", "worried", "celebrating"]),
  tip: z.string().nullable(),
});

export type IdentifyOutput = z.infer<typeof IdentifyOutputZ>;
export type DiagnoseOutput = z.infer<typeof DiagnoseOutputZ>;
export type WeedOutput = z.infer<typeof WeedOutputZ>;
export type WaterCheckOutput = z.infer<typeof WaterCheckOutputZ>;
export type ToxicityOutput = z.infer<typeof ToxicityOutputZ>;
export type CarePlanOutput = z.infer<typeof CarePlanOutputZ>;
export type SearchOutput = z.infer<typeof SearchOutputZ>;
export type DailyNoteOutput = z.infer<typeof DailyNoteOutputZ>;
