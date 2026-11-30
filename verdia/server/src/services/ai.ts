import type Anthropic from "@anthropic-ai/sdk";
import type { z } from "zod";
import { callStructured, imageBlocks } from "../anthropic/structured.js";
import type { Config } from "../config.js";
import { ApiError } from "../lib/errors.js";
import {
  processCarePlan,
  processDailyNote,
  processDiagnose,
  processIdentify,
  processSearch,
  processToxicity,
  processWaterCheck,
  processWeed,
  DEFAULT_PHOTO_TIP,
} from "../lib/postprocess.js";
import type { IdentifyOutput, DiagnoseOutput, WeedOutput, WaterCheckOutput, ToxicityOutput, CarePlanOutput, DailyNoteOutput } from "../schemas/outputs.js";
import {
  CARE_PLAN_OUTPUT, CarePlanOutputZ, DAILY_NOTE_OUTPUT, DailyNoteOutputZ, DIAGNOSE_OUTPUT, DiagnoseOutputZ,
  IDENTIFY_OUTPUT, IdentifyOutputZ, SEARCH_OUTPUT, SearchOutputZ, TOXICITY_OUTPUT, ToxicityOutputZ,
  WATER_CHECK_OUTPUT, WaterCheckOutputZ, WEED_OUTPUT, WeedOutputZ,
} from "../schemas/outputs.js";
import type {
  CarePlanRequest, DailyNoteQuery, DiagnoseRequest, IdentifyRequest, ToxicityRequest, WaterCheckRequest, WeedRequest,
} from "../schemas/requests.js";
import type {
  CarePlanResult, DailyNoteResult, DiagnoseResult, IdentifyResult, Locale, SearchResult, ToxicityResult, WaterCheckResult, WeedResult,
} from "../schemas/types.js";
import { carePlanPrompt } from "../prompts/carePlan.js";
import { dailyNotePrompt } from "../prompts/dailyNote.js";
import { diagnosePrompt } from "../prompts/diagnose.js";
import { identifyPrompt } from "../prompts/identify.js";
import { searchPrompt } from "../prompts/search.js";
import type { Prompt } from "../prompts/shared.js";
import { toxicityPrompt } from "../prompts/toxicity.js";
import { waterCheckPrompt } from "../prompts/waterCheck.js";
import { weedPrompt } from "../prompts/weed.js";
import {
  carePlanFixture, DAILY_NOTE_FIXTURE, DIAGNOSE_FIXTURE, IDENTIFY_FIXTURE, SEARCH_FIXTURE, TOXICITY_FIXTURE,
  WATER_CHECK_FIXTURE, WEED_FIXTURE,
} from "../mock/fixtures.js";
import { sleep, throwForErrorScenario, type MockScenario } from "../mock/scenarios.js";

export interface CallCtx {
  config: Config;
  scenario: MockScenario | null;
  signal?: AbortSignal;
}
export interface AiOut<T> {
  result: T;
  latencyMs: number;
  mock: boolean;
}

interface Spec<TOut, TRes> {
  schema: object;
  zod: z.ZodType<TOut>;
  effort: "low" | "medium";
  prompt: Prompt;
  images?: Array<{ mediaType: string; data: string }> | null;
  mock: () => TOut;
  post: (raw: TOut) => TRes;
}

async function run<TOut, TRes>(ctx: CallCtx, spec: Spec<TOut, TRes>): Promise<AiOut<TRes>> {
  const started = Date.now();
  if (ctx.config.mock) {
    throwForErrorScenario(ctx.scenario);
    if (ctx.scenario === "invalid") throw new ApiError(502, "UPSTREAM_INVALID", "The AI response did not match the expected format.");
    if (ctx.config.mockLatencyMs > 0) await sleep(ctx.config.mockLatencyMs);
    const raw = spec.zod.parse(spec.mock());
    return { result: spec.post(raw), latencyMs: Date.now() - started, mock: true };
  }
  const userContent: Anthropic.ContentBlockParam[] = [
    ...(spec.images ? imageBlocks(spec.images) : []),
    { type: "text", text: spec.prompt.text },
  ];
  const { data, latencyMs } = await callStructured({
    system: spec.prompt.system,
    userContent,
    schema: spec.schema,
    zod: spec.zod,
    effort: spec.effort,
    signal: ctx.signal,
  });
  return { result: spec.post(data), latencyMs, mock: false };
}

const clone = <T>(v: T): T => structuredClone(v);

export async function identify(input: IdentifyRequest, ctx: CallCtx): Promise<AiOut<IdentifyResult>> {
  return run(ctx, {
    schema: IDENTIFY_OUTPUT, zod: IdentifyOutputZ, effort: "medium", prompt: identifyPrompt(input), images: input.images,
    mock: (): IdentifyOutput => {
      const f = clone(IDENTIFY_FIXTURE[input.locale as Locale]);
      if (ctx.scenario === "not_plant") {
        return { isPlant: false, imageQuality: "good", top: null, alternatives: [], careProfile: null, toxicity: null, funFact: null, needsAnotherPhoto: true, photoTip: DEFAULT_PHOTO_TIP[input.locale] };
      }
      if (ctx.scenario === "uncertain" && f.top) {
        f.top.confidence = 0.32;
        f.alternatives = f.alternatives.map((a, i) => ({ ...a, confidence: i === 0 ? 0.27 : 0.2 }));
        f.imageQuality = "blurry";
      }
      return f;
    },
    post: (raw) => processIdentify(raw, input.locale),
  });
}

export async function diagnose(input: DiagnoseRequest, ctx: CallCtx): Promise<AiOut<DiagnoseResult>> {
  return run(ctx, {
    schema: DIAGNOSE_OUTPUT, zod: DiagnoseOutputZ, effort: "medium", prompt: diagnosePrompt(input), images: input.images,
    mock: (): DiagnoseOutput => {
      const f = clone(DIAGNOSE_FIXTURE[input.locale]);
      if (ctx.scenario === "not_plant") return { isPlant: false, plantGuess: null, overallHealth: "healthy", issues: [], primaryIssueIndex: null, treatmentPlan: null, needsAnotherPhoto: true, photoTip: DEFAULT_PHOTO_TIP[input.locale] };
      if (ctx.scenario === "healthy") return { ...f, overallHealth: "healthy", issues: [], primaryIssueIndex: null, treatmentPlan: null };
      if (ctx.scenario === "uncertain") {
        f.issues = f.issues.map((i, k) => ({ ...i, confidence: k === 0 ? 0.35 : 0.2 }));
      }
      return f;
    },
    post: (raw) => processDiagnose(raw, input.locale),
  });
}

export async function weed(input: WeedRequest, ctx: CallCtx): Promise<AiOut<WeedResult>> {
  return run(ctx, {
    schema: WEED_OUTPUT, zod: WeedOutputZ, effort: "low", prompt: weedPrompt(input), images: input.images,
    mock: (): WeedOutput => {
      const f = clone(WEED_FIXTURE[input.locale]);
      if (ctx.scenario === "not_plant") return { ...f, isPlant: false, classification: "uncertain", scientificName: null, commonName: null, confidence: 0.9, usefulness: null, recommendation: "monitor" };
      if (ctx.scenario === "uncertain") return { ...f, classification: "uncertain", confidence: 0.3, recommendation: "monitor" };
      return f;
    },
    post: processWeed,
  });
}

export async function waterCheck(input: WaterCheckRequest, ctx: CallCtx): Promise<AiOut<WaterCheckResult>> {
  return run(ctx, {
    schema: WATER_CHECK_OUTPUT, zod: WaterCheckOutputZ, effort: "low", prompt: waterCheckPrompt(input), images: input.images,
    mock: (): WaterCheckOutput => {
      const f = clone(WATER_CHECK_FIXTURE[input.locale]);
      if (ctx.scenario === "uncertain") return { ...f, confidence: 0.3, needsWater: "unclear", soilMoisture: "unknown", visibleSubject: "unclear" };
      return f;
    },
    post: processWaterCheck,
  });
}

export async function toxicity(input: ToxicityRequest, ctx: CallCtx): Promise<AiOut<ToxicityResult>> {
  return run(ctx, {
    schema: TOXICITY_OUTPUT, zod: ToxicityOutputZ, effort: "low", prompt: toxicityPrompt(input), images: input.images,
    mock: (): ToxicityOutput => {
      const f = clone(TOXICITY_FIXTURE[input.locale]);
      if (ctx.scenario === "not_plant") return { ...f, isPlant: false, identifiedPlant: null, overallRisk: "unknown", groups: [] };
      if (ctx.scenario === "uncertain" && f.identifiedPlant) {
        // Model claims "non_toxic" with low confidence: the server must downgrade it to "unknown".
        f.identifiedPlant.confidence = 0.3;
        f.overallRisk = "non_toxic";
        f.groups = f.groups.map((g) => ({ ...g, risk: "non_toxic" }));
      }
      return f;
    },
    post: (raw) => processToxicity(raw, input.locale),
  });
}

export async function carePlan(input: CarePlanRequest, ctx: CallCtx): Promise<AiOut<CarePlanResult>> {
  return run(ctx, {
    schema: CARE_PLAN_OUTPUT, zod: CarePlanOutputZ, effort: "medium", prompt: carePlanPrompt(input),
    mock: (): CarePlanOutput => {
      const f = carePlanFixture(input.locale, input.speciesName);
      if (ctx.scenario === "not_plant") return { ...f, matched: false, careProfile: null, toxicity: null };
      return f;
    },
    post: processCarePlan,
  });
}

export async function search(input: { q: string; locale: Locale }, ctx: CallCtx): Promise<AiOut<SearchResult>> {
  return run(ctx, {
    schema: SEARCH_OUTPUT, zod: SearchOutputZ, effort: "low", prompt: searchPrompt(input),
    mock: () => clone(SEARCH_FIXTURE[input.locale]),
    post: (raw) => processSearch(raw, input.q),
  });
}

export async function dailyNote(input: DailyNoteQuery, ctx: CallCtx): Promise<AiOut<DailyNoteResult>> {
  return run(ctx, {
    schema: DAILY_NOTE_OUTPUT, zod: DailyNoteOutputZ, effort: "low", prompt: dailyNotePrompt(input),
    mock: (): DailyNoteOutput => {
      const f = clone(DAILY_NOTE_FIXTURE[input.locale]);
      if (input.sick > 0) f.mood = "worried";
      else if (input.streak >= 7) f.mood = "celebrating";
      else if (input.weather === "rain" || input.weather === "snow" || input.weather === "storm") f.mood = "thinking";
      return f;
    },
    post: processDailyNote,
  });
}

/** Mutable service table so routes call through it and tests can spy on individual functions. */
export const ai = { identify, diagnose, weed, waterCheck, toxicity, carePlan, search, dailyNote };
export type AiServices = typeof ai;
