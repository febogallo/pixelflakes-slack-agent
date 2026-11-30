import type { Locale } from "../schemas/types.js";
import { preamble, type Prompt } from "./shared.js";

export function searchPrompt(input: { q: string; locale: Locale }): Prompt {
  const system = `${preamble(input.locale)}

Task: answer a search query for a plant app. Return up to 8 items that are relevant to the query, mixing kinds ("species", "care_tip", "disease") when the query is ambiguous ("yellow leaves" -> diseases + care tips; "pothos" -> species + tips). Never fabricate obscure species. If the query is not about plants or gardening, return items: []. Each summary is 1 to 3 sentences. tags: at most 4 short tags such as "pet-safe" or "low light".`;
  return { system, text: `Query: ${input.q}` };
}
