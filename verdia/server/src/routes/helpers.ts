import type { Request, Response } from "express";
import type { Config } from "../config.js";
import { scenarioOf } from "../mock/scenarios.js";
import type { CallCtx } from "../services/ai.js";

export function sendResult<T>(res: Response, result: T, meta: { mock: boolean; model: string | null; latencyMs: number }) {
  res.json({ result, meta });
}

/** Builds the AI call context; the AbortController fires if the client disconnects before the response ends. */
export function ctxFor(req: Request, res: Response, config: Config): CallCtx {
  const ac = new AbortController();
  res.on("close", () => {
    if (!res.writableEnded) ac.abort();
  });
  return { config, scenario: config.mock ? scenarioOf(req) : null, signal: ac.signal };
}
