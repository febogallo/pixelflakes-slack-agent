import type { ToxicityRequest } from "../schemas/requests.js";
import { preamble, type Prompt } from "./shared.js";

export function toxicityPrompt(input: ToxicityRequest): Prompt {
  const system = `${preamble(input.locale)}

Task: report the toxicity of a plant. This is safety-critical.
- Identify the plant (photo and/or the name given). Report risk PER GROUP, always covering at least cats, dogs and children. Add horses, birds, small_mammals or adults when relevant. Name the toxic parts, the compounds (for example "insoluble calcium oxalates") and typical symptoms.
- ifIngested must: name which animals and people are at risk; tell pet owners to contact a veterinarian or an animal poison control line immediately; tell people to contact a doctor or poison control (and emergency services if there is trouble breathing, swelling of the throat, seizures or unconsciousness); and say not to induce vomiting unless a professional instructs it. Keep it to at most 4 sentences.
- Lilies (Lilium, Hemerocallis) are SEVERE for cats (kidney failure), including pollen and vase water. Always state this when relevant.
- Never say "safe" when uncertain. Use "unknown". Low-confidence non_toxic answers are overridden by the server.
- safeAlternatives: 2 to 4 pet-safe plants with a similar look.
- If the input is not a plant, set isPlant=false and identifiedPlant=null.`;
  const text = `Plant name given: ${input.speciesName ?? "none"}\nPhotos: ${input.images?.length ?? 0}`;
  return { system, text };
}
