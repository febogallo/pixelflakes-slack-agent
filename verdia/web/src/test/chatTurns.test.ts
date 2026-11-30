import { describe, expect, it } from "vitest";
import { buildTurns, trimTurns } from "../domain/chatTurns";
import type { ChatMessage } from "../domain/types";
import type { ChatTurn } from "../api/types";

let n = 0;
function msg(role: "user" | "assistant", over: Partial<ChatMessage> = {}): ChatMessage {
  n++;
  return { id: "m" + n, threadId: "t", role, text: role + n, photoId: null, createdAt: String(1000 + n), status: "complete", apiContent: null, proposals: [], ...over };
}

describe("buildTurns", () => {
  it("replays assistant apiContent verbatim and attaches tool results to the next user turn", () => {
    const blocks = [{ type: "thinking", thinking: "x", signature: "s" }, { type: "tool_use", id: "toolu_1", name: "propose_care_log", input: { a: 1 } }];
    const proposal = { toolUseId: "toolu_1", input: { plantId: "p", careType: "water" as const, date: "2026-11-30", note: null, summary: "s" }, status: "confirmed" as const, careLogId: "c", resolvedAt: "x" };
    const turns = buildTurns([msg("user"), msg("assistant", { apiContent: blocks, proposals: [proposal] }), msg("user")]);
    expect(turns).toHaveLength(3);
    const a = turns[1] as Extract<ChatTurn, { role: "assistant" }>;
    expect(a.apiContent).toBe(blocks);
    const u = turns[2] as Extract<ChatTurn, { role: "user" }>;
    expect(u.toolResults).toEqual([{ toolUseId: "toolu_1", status: "confirmed" }]);
    expect((turns[0] as Extract<ChatTurn, { role: "user" }>).toolResults).toEqual([]);
  });

  it("sends the image only on the last user turn and skips non-complete messages", () => {
    const img = { mediaType: "image/jpeg" as const, data: "AAAA" };
    const turns = buildTurns([msg("user"), msg("assistant", { status: "error" }), msg("user"), msg("assistant", { status: "aborted" }), msg("user")], { lastImage: img });
    expect(turns.map((t) => t.role)).toEqual(["user", "user", "user"]);
    expect((turns[0] as { image?: unknown }).image).toBeNull();
    expect((turns[2] as { image?: unknown }).image).toBe(img);
  });
});

describe("trimTurns", () => {
  const u = (): ChatTurn => ({ role: "user", text: "u", image: null, toolResults: [] });
  const a = (): ChatTurn => ({ role: "assistant", text: "a", apiContent: null });
  it("keeps everything under the cap", () => {
    const turns = [u(), a(), u()];
    expect(trimTurns(turns)).toEqual(turns);
  });
  it("drops whole turns until <= 40 and the first turn is a user turn without tool results", () => {
    const turns: ChatTurn[] = [];
    for (let i = 0; i < 25; i++) turns.push({ role: "user", text: "u" + i, image: null, toolResults: i % 3 === 0 ? [] : [{ toolUseId: "x", status: "pending" }] }, a());
    const out = trimTurns(turns);
    expect(out.length).toBeLessThanOrEqual(40);
    expect(out[0].role).toBe("user");
    expect((out[0] as { toolResults?: unknown[] }).toolResults).toEqual([]);
  });
  it("never trims to an empty request: falls back to the last user turn without tool results", () => {
    const ur = (): ChatTurn => ({ role: "user", text: "u", image: null, toolResults: [{ toolUseId: "t", status: "pending" }] });
    const turns: ChatTurn[] = [a()];
    for (let i = 0; i < 25; i++) turns.push(ur(), a());
    turns.push(ur());
    const out = trimTurns(turns);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ role: "user", toolResults: [] });
  });
});
