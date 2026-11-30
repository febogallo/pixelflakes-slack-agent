import type { IdentifyRequest } from "../schemas/requests.js";
import { preamble, type Prompt } from "./shared.js";

export function identifyPrompt(input: IdentifyRequest): Prompt {
  const system = `${preamble(input.locale)}

Task: identify the plant in the photos.
- Identify the main plant in the photos (several photos show the same plant). Give the species-level scientific name. Use genus + "sp." only if the species can't be determined. Give up to 3 plausible alternatives with what distinguishes them.
- Fill careProfile for the TOP match, assuming a typical home. waterIntervalDays is for spring/summer, indoors, a plastic pot with drainage. winterWaterMultiplier >= 1.
- toxicity: use ASPCA-style knowledge for cats/dogs and general knowledge for children. Use "unknown" rather than guess.
- isPlant=false: top, careProfile and toxicity are null and alternatives is [].
- Set imageQuality honestly. If confidence < 0.5 or quality isn't "good", set needsAnotherPhoto=true and a specific photoTip (for example "Photograph a single leaf against a plain background").
- funFact: one short, true, non-alarming fact, or null.`;
  const c = input.context;
  const loc = c && c.lat !== null && c.lon !== null ? `${c.lat.toFixed(1)}, ${c.lon.toFixed(1)}` : "unknown";
  const text = `Location: ${loc}\nSetting: ${c?.gardenType ?? "unknown"}\nPhotos: ${input.images.length}`;
  return { system, text };
}
