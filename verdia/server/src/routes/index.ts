import { Router } from "express";
import type { Config } from "../config.js";
import { notFound } from "../lib/errors.js";
import { rateLimit } from "../lib/rateLimit.js";
import { carePlanRouter } from "./carePlan.js";
import { chatRouter } from "./chat.js";
import { dailyNoteRouter } from "./dailyNote.js";
import { diagnoseRouter } from "./diagnose.js";
import { geocodeRouter } from "./geocode.js";
import { healthRouter } from "./health.js";
import { identifyRouter } from "./identify.js";
import { searchRouter } from "./search.js";
import { toxicityRouter } from "./toxicity.js";
import { waterCheckRouter } from "./waterCheck.js";
import { weatherRouter } from "./weather.js";
import { weedRouter } from "./weed.js";

export function apiRouter(config: Config) {
  const api = Router();
  api.use(healthRouter(config));
  api.use(weatherRouter(config));
  api.use(geocodeRouter(config));
  // AI routes share one per-IP limiter, applied once per request (SPEC 4.2).
  api.use(
    ["/identify", "/diagnose", "/weed", "/water-check", "/toxicity", "/care-plan", "/search", "/daily-note", "/chat"],
    rateLimit(config.rateLimitMax, config.rateLimitWindowMs),
  );
  api.use(identifyRouter(config));
  api.use(diagnoseRouter(config));
  api.use(weedRouter(config));
  api.use(waterCheckRouter(config));
  api.use(toxicityRouter(config));
  api.use(carePlanRouter(config));
  api.use(searchRouter(config));
  api.use(dailyNoteRouter(config));
  api.use(chatRouter(config));
  api.use(notFound);
  return api;
}
