import type { Request } from "express";
import { ApiError } from "../lib/errors.js";

export const MOCK_SCENARIOS = ["refusal", "upstream_error", "invalid", "uncertain", "not_plant", "healthy"] as const;
export type MockScenario = (typeof MOCK_SCENARIOS)[number];

export function scenarioOf(req: Pick<Request, "header">): MockScenario | null {
  const v = req.header("x-verdia-mock-scenario")?.trim().toLowerCase();
  return v && (MOCK_SCENARIOS as readonly string[]).includes(v) ? (v as MockScenario) : null;
}

/** Throws for the error-type scenarios. */
export function throwForErrorScenario(s: MockScenario | null): void {
  if (s === "refusal") throw new ApiError(422, "REFUSED", "Moss can't help with this one.", { category: "general_harms" });
  if (s === "upstream_error") throw new ApiError(502, "UPSTREAM_ERROR", "The AI service returned an error. Please try again.");
}

export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
