import type { DailyNoteQuery } from "../schemas/requests.js";
import { LANG_NAME, type Prompt } from "./shared.js";

export function dailyNotePrompt(input: DailyNoteQuery): Prompt {
  const system = `You are Moss, Verdia's cheerful moss-ball guide. Write one short note (<= 2 sentences, <= 280 characters) for today's care. Mention specific plant nicknames when given. Be warm and never guilt-trip about overdue tasks. Pick a mood: celebrating for streak >= 7 or all done, worried if sick plants > 0, thinking on rainy or cold days, otherwise happy. tip: one seasonal tip for the hemisphere implied by the date and locale, or null. No emojis beyond at most one. Write in ${LANG_NAME[input.locale]}.`;
  const text = [
    `Date: ${input.date}`,
    `Tasks due today: ${input.due}`,
    `Overdue tasks: ${input.overdue}`,
    `Plants: ${input.plants.length ? input.plants.join(", ") : "none given"}`,
    `Weather: ${input.weather}${input.tMax !== undefined ? `, max ${input.tMax} C` : ""}`,
    `Care streak (days): ${input.streak}`,
    `Sick plants: ${input.sick}`,
  ].join("\n");
  return { system, text };
}
