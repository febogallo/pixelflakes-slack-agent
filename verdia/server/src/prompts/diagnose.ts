import type { DiagnoseRequest } from "../schemas/requests.js";
import { preamble, type Prompt } from "./shared.js";

export function diagnosePrompt(input: DiagnoseRequest): Prompt {
  const system = `${preamble(input.locale)}

Task: diagnose the plant's health problems from the photos.
- Look for disease, pests, nutrient, watering, light and temperature problems, and physical damage. List up to 4 issues with the visible evidence for each. Never name an issue that has no visible evidence.
- If the plant looks healthy, set overallHealth="healthy", issues=[] and treatmentPlan=null. Use photoTip only when a better photo is needed.
- Treatment plan: 2 to 6 ordered, safe, home-friendly steps (isolate the plant, remove affected leaves, adjust watering, treat with neem oil or insecticidal soap, repot with fresh soil, and so on). dayOffset gives when to start a step (0 = today). Use repeatEveryDays + occurrences for repeated steps. Use careType water/repot/... when the step IS that care action. Otherwise use "treatment".
- Never recommend banned or restricted pesticides. When suggesting a chemical, prefer the least toxic option and add "follow the label, keep away from pets and children".
- whenToSeekExpert: concrete triggers (for example "spreading to new leaves after 2 weeks").
- If the plant species is given, trust it unless the photo clearly contradicts it.`;
  const p = input.plant;
  const known = p ? `${p.commonName}${p.scientificName ? ` (${p.scientificName})` : ""}` : "unknown";
  const text = `Known plant: ${known}\nUser notes: ${input.symptomsNote ?? "none"}\nSetting: ${input.gardenType ?? "unknown"}`;
  return { system, text };
}
