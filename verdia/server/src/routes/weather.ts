import { Router } from "express";
import type { Config } from "../config.js";
import { asyncHandler } from "../lib/errors.js";
import { validateQuery } from "../lib/validate.js";
import { WeatherQuery } from "../schemas/requests.js";
import { getWeather } from "../services/weather.js";
import { sendResult } from "./helpers.js";

export function weatherRouter(config: Config) {
  const r = Router();
  r.get(
    "/weather",
    validateQuery(WeatherQuery),
    asyncHandler(async (_req, res) => {
      const started = Date.now();
      const { lat, lon } = res.locals.input as { lat: number; lon: number };
      const result = await getWeather(lat, lon, config);
      sendResult(res, result, { mock: config.mockWeather, model: null, latencyMs: Date.now() - started });
    }),
  );
  return r;
}
