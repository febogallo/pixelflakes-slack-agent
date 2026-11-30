import type { CarePlanRequest } from "../schemas/requests.js";
import { preamble, type Prompt } from "./shared.js";

export function carePlanPrompt(input: CarePlanRequest): Prompt {
  const system = `${preamble(input.locale)}

Task: given a species or common name, resolve it to the most likely species (matched=false if the name is not a plant; then careProfile and toxicity are null). Return a careProfile for a typical home: waterIntervalDays is for spring/summer, indoors, a plastic pot with drainage; winterWaterMultiplier >= 1. Use "unknown" toxicity levels rather than guess. Add a 2 to 3 sentence summary.`;
  return { system, text: `Plant name: ${input.speciesName}` };
}
