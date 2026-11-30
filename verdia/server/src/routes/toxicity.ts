import { Router } from "express";
import type { Config } from "../config.js";
import { asyncHandler } from "../lib/errors.js";
import { validateBody } from "../lib/validate.js";
import { ToxicityRequest } from "../schemas/requests.js";
import { ai } from "../services/ai.js";
import { ctxFor, sendResult } from "./helpers.js";

export function toxicityRouter(config: Config) {
  const r = Router();
  r.post(
    "/toxicity",
    validateBody(ToxicityRequest),
    asyncHandler(async (req, res) => {
      const out = await ai.toxicity(res.locals.input, ctxFor(req, res, config));
      sendResult(res, out.result, { mock: out.mock, model: config.model, latencyMs: out.latencyMs });
    }),
  );
  return r;
}
