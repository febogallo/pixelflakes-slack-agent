import Anthropic from "@anthropic-ai/sdk";

let instance: Anthropic | null = null;

/** Lazy singleton; only used in live mode. Reads ANTHROPIC_API_KEY from the environment. */
export function getClient(): Anthropic {
  if (!instance) instance = new Anthropic();
  return instance;
}

/** Test hook. */
export function setClientForTests(c: Anthropic | null) {
  instance = c;
}
