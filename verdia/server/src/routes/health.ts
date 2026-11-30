import { Router } from "express";
import type { Config } from "../config.js";

export function healthRouter(config: Config) {
  const r = Router();
  r.get("/health", (_req, res) => {
    res.json({
      status: "ok",
      mode: config.mock ? "mock" : "live",
      model: config.model,
      weather: config.mockWeather ? "mock" : "live",
      version: config.version,
      time: new Date().toISOString(),
    });
  });
  return r;
}
