import { Router } from "express";
import type { Config } from "../config.js";
import { asyncHandler } from "../lib/errors.js";
import { LruCache } from "../lib/lru.js";
import { validateQuery } from "../lib/validate.js";
import { scenarioOf } from "../mock/scenarios.js";
import { DailyNoteQuery } from "../schemas/requests.js";
import type { DailyNoteResult } from "../schemas/types.js";
import { ai } from "../services/ai.js";
import { ctxFor, sendResult } from "./helpers.js";

export function dailyNoteRouter(config: Config) {
  const r = Router();
  const cache = new LruCache<{ result: DailyNoteResult; mock: boolean }>(500, 12 * 60 * 60 * 1000);
  r.get(
    "/daily-note",
    validateQuery(DailyNoteQuery),
    asyncHandler(async (req, res) => {
      const input = res.locals.input as DailyNoteQuery;
      const key = JSON.stringify({ ...input, plants: input.plants.map((p) => p.toLowerCase()) });
      const bypass = config.mock && scenarioOf(req) !== null;
      const hit = bypass ? undefined : cache.get(key);
      if (hit) return sendResult(res, hit.result, { mock: hit.mock, model: config.model, latencyMs: 0 });
      const out = await ai.dailyNote(input, ctxFor(req, res, config));
      if (!bypass) cache.set(key, { result: out.result, mock: out.mock });
      sendResult(res, out.result, { mock: out.mock, model: config.model, latencyMs: out.latencyMs });
    }),
  );
  return r;
}
