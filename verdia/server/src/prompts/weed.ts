import type { WeedRequest } from "../schemas/requests.js";
import { preamble, type Prompt } from "./shared.js";

export function weedPrompt(input: WeedRequest): Prompt {
  const system = `${preamble(input.locale)}

Task: decide whether the plant in the photos is a weed or a wildflower.
- Classify the plant: "weed" (an unwanted, aggressive spontaneous plant), "wildflower" (a spontaneous plant with ecological or ornamental value that can be kept), "cultivated" (a garden or crop plant), or "uncertain".
- Mention invasiveness relative to the location if it is given. Otherwise set regionNote to null.
- Removal method: mechanical first (pull it with the root, mulch). Chemical only as a last resort, with a safety note.
- usefulness: any edible or medicinal use must carry "only if 100% identified". If confidence < 0.75, usefulness must be null.
- If isPlant is false, use classification "uncertain" and null names.`;
  const has = input.lat !== null && input.lon !== null;
  const text = `Location: ${has ? `${input.lat!.toFixed(1)}, ${input.lon!.toFixed(1)}` : "unknown"}\nPhotos: ${input.images.length}`;
  return { system, text };
}
