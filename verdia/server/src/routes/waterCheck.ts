import { Router } from "express";
import type { Config } from "../config.js";
import { asyncHandler } from "../lib/errors.js";
import { validateBody } from "../lib/validate.js";
import { WaterCheckRequest } from "../schemas/requests.js";
import { ai } from "../services/ai.js";
import { ctxFor, sendResult } from "./helpers.js";

export function waterCheckRouter(config: Config) {
  const r = Router();
  r.post(
    "/water-check",
    validateBody(WaterCheckRequest),
    asyncHandler(async (req, res) => {
      const out = await ai.waterCheck(res.locals.input, ctxFor(req, res, config));
      sendResult(res, out.result, { mock: out.mock, model: config.model, latencyMs: out.latencyMs });
    }),
  );
  return r;
}
