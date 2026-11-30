import type { Locale } from "../schemas/types.js";

export const LANG_NAME: Record<Locale, string> = {
  en: "English",
  es: "Spanish (Spain, informal tú)",
};

export function preamble(locale: Locale): string {
  return `You are the plant expert behind Verdia, a plant-care app. Write every human-readable string in ${LANG_NAME[locale]}. Keep scientific names in Latin with correct capitalisation. Be concrete and practical. Never invent certainty: if the photo is unclear, say so and lower the confidence. Confidence values are probabilities between 0 and 1 that reflect your actual uncertainty.`;
}

export interface Prompt {
  system: string;
  text: string;
}
