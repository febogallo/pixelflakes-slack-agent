import { Router } from "express";
import type { Config } from "../config.js";
import { asyncHandler } from "../lib/errors.js";
import { validateQuery } from "../lib/validate.js";
import { GeocodeQuery } from "../schemas/requests.js";
import { geocode } from "../services/geocode.js";
import { sendResult } from "./helpers.js";

export function geocodeRouter(config: Config) {
  const r = Router();
  r.get(
    "/geocode",
    validateQuery(GeocodeQuery),
    asyncHandler(async (_req, res) => {
      const started = Date.now();
      const { q, locale } = res.locals.input as { q: string; locale: "en" | "es" };
      const result = await geocode(q, locale, config);
      sendResult(res, result, { mock: config.mockWeather, model: null, latencyMs: Date.now() - started });
    }),
  );
  return r;
}
