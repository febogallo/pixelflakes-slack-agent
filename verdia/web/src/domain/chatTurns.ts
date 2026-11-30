// SPEC 4.10: maps stored chat messages to API turns and applies the trimming rule.
import type { ChatTurn, ImageInput } from "../api/types";
import type { ChatMessage } from "./types";

export const MAX_TURNS = 40;

export interface TurnOptions {
  /** base64 for the photo of the LAST user message (older images are dropped). */
  lastImage?: ImageInput | null;
}

/**
 * Builds API turns from stored messages (oldest first). Only complete messages are sent.
 * A user turn that follows an assistant turn carries the tool results of that turn's proposals
 * (current proposal status). The assistant `apiContent` is replayed verbatim.
 */
export function buildTurns(messages: ChatMessage[], opts: TurnOptions = {}): ChatTurn[] {
  const usable = messages.filter((m) => m.status === "complete");
  const lastUserIdx = usable.map((m) => m.role).lastIndexOf("user");
  const turns: ChatTurn[] = [];
  usable.forEach((m, i) => {
    if (m.role === "assistant") {
      turns.push({ role: "assistant", text: m.text, apiContent: m.apiContent });
      return;
    }
    const prev = usable[i - 1];
    const toolResults =
      prev && prev.role === "assistant"
        ? prev.proposals.map((p) => ({ toolUseId: p.toolUseId, status: p.status }))
        : [];
    turns.push({
      role: "user",
      text: m.text,
      image: i === lastUserIdx ? (opts.lastImage ?? null) : null,
      toolResults,
    });
  });
  return turns;
}

/** Drops whole turns from the start until count <= 40 and the first turn is a user turn with no tool results. */
export function trimTurns(turns: ChatTurn[], max = MAX_TURNS): ChatTurn[] {
  let start = 0;
  const ok = (i: number) => {
    const t = turns[i];
    return t.role === "user" && (t.toolResults?.length ?? 0) === 0;
  };
  while (start < turns.length && (turns.length - start > max || !ok(start))) start++;
  const kept = turns.slice(start);
  if (kept.length > 0 || turns.length === 0) return kept;
  // Every candidate start carried tool results (e.g. a long run of proposals): never send an empty
  // request (the server needs >= 1 turn ending with the user). Keep the last user turn on its own; its
  // tool results would point at a dropped assistant turn, so they go too.
  const last = turns[turns.length - 1];
  return last.role === "user" ? [{ ...last, toolResults: [] }] : [];
}
