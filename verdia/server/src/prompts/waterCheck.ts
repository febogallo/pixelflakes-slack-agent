import type { WaterCheckRequest } from "../schemas/requests.js";
import { preamble, type Prompt } from "./shared.js";

export function waterCheckPrompt(input: WaterCheckRequest): Prompt {
  const system = `${preamble(input.locale)}

Task: judge from the photos whether the plant needs water.
- Judge from the soil colour and texture, cracks, pot-edge gaps, and the posture and turgor of the leaves. If the soil isn't visible, say so (visibleSubject) and lower the confidence.
- Account for the species' needs and the days since the last watering if they are given. Succulents and cacti tolerate drying out. Ferns and calatheas don't.
- Look for overwatering signs (soggy soil, yellowing lower leaves, mould on the soil surface, gnats) and set overwateringWarning.
- checkAgainInDays: when to re-check if not watering now.`;
  const p = input.plant;
  const plant = p ? `${p.commonName}${p.scientificName ? ` (${p.scientificName})` : ""}` : "unknown";
  const text = [
    `Plant: ${plant}`,
    `Pot: ${input.potType ?? "unknown"}`,
    `Last watered: ${input.lastWateredDaysAgo !== null ? `${input.lastWateredDaysAgo} days ago` : "unknown"}`,
    `Usual interval: ${input.waterIntervalDays !== null ? `${input.waterIntervalDays} days` : "unknown"}`,
  ].join("\n");
  return { system, text };
}
