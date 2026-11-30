import type Anthropic from "@anthropic-ai/sdk";
import type { Request, Response } from "express";
import { randomUUID } from "node:crypto";
import { MODEL, type Config } from "../config.js";
import { mapSdkError } from "../lib/errors.js";
import { initSse, sendEvent, startPing } from "../lib/sse.js";
import { MOSS_SYSTEM_PROMPT, renderGardenContext } from "../prompts/moss.js";
import { PROPOSE_CARE_LOG_TOOL } from "../schemas/outputs.js";
import { ProposeCareLogInputSchema, type ChatRequest, type ChatTurn } from "../schemas/requests.js";
import { getClient } from "./client.js";

export const TOOL_RESULT_TEXT = {
  confirmed: "The user confirmed. The care log was saved in the app.",
  declined: "The user declined. Nothing was logged.",
  pending: "The user has not confirmed yet. Do not treat this as logged.",
} as const;

type ToolStatus = keyof typeof TOOL_RESULT_TEXT;

function toolUseIds(content: unknown[] | null | undefined): string[] {
  if (!content) return [];
  const ids: string[] = [];
  for (const b of content) {
    const blk = b as { type?: string; id?: unknown };
    if (blk && blk.type === "tool_use" && typeof blk.id === "string") ids.push(blk.id);
  }
  return ids;
}

/** Map client turns to Anthropic messages (SPEC 4.10). apiContent is passed back unchanged. */
export function buildMessages(turns: ChatTurn[]): Anthropic.MessageParam[] {
  const out: Anthropic.MessageParam[] = [];
  let pendingToolIds: string[] = [];
  // The image is only honoured on the LAST user turn (SPEC 4.10); older ones are dropped here too.
  const lastUserIdx = turns.map((t) => t.role).lastIndexOf("user");
  for (const [i, turn] of turns.entries()) {
    if (turn.role === "assistant") {
      const content = (turn.apiContent ?? [{ type: "text", text: turn.text }]) as Anthropic.ContentBlockParam[];
      out.push({ role: "assistant", content });
      pendingToolIds = turn.apiContent ? toolUseIds(turn.apiContent) : [];
      continue;
    }
    const given = new Map<string, ToolStatus>();
    for (const r of turn.toolResults) if (!given.has(r.toolUseId)) given.set(r.toolUseId, r.status);
    const content: Anthropic.ContentBlockParam[] = [];
    // Exactly one tool_result per tool_use of the preceding assistant turn; unknown ids are dropped.
    for (const id of pendingToolIds) {
      content.push({ type: "tool_result", tool_use_id: id, content: TOOL_RESULT_TEXT[given.get(id) ?? "pending"] });
    }
    pendingToolIds = [];
    if (turn.image && i === lastUserIdx) {
      content.push({ type: "image", source: { type: "base64", media_type: turn.image.mediaType, data: turn.image.data } });
    }
    if (turn.text.trim().length > 0 || content.length === 0) {
      content.push({ type: "text", text: turn.text.trim().length > 0 ? turn.text : "(no text)" });
    }
    out.push({ role: "user", content });
  }
  return out;
}

/** Validates a propose_care_log tool input; returns null when invalid. */
export function validateProposal(input: unknown, today: string, plantIds?: Set<string>) {
  const parsed = ProposeCareLogInputSchema.safeParse(input);
  if (!parsed.success) return null;
  const p = parsed.data;
  const ms = (d: string) => Date.parse(d + "T00:00:00Z");
  const t = ms(today);
  const d = ms(p.date);
  if (Number.isNaN(d) || Number.isNaN(t)) return null;
  if (d > t || d < t - 14 * 86400000) return null;
  if (plantIds && !plantIds.has(p.plantId)) return null;
  return p;
}

export function chatErrorEvent(err: unknown): { code: string; message: string } {
  const mapped = mapSdkError(err);
  if (mapped) {
    const code = mapped.code === "CONFIG_ERROR" ? "INTERNAL" : mapped.code;
    return { code, message: mapped.message };
  }
  return { code: "INTERNAL", message: "Something went wrong on the server." };
}

export async function streamChat(req: Request, res: Response, input: ChatRequest, _config: Config) {
  const messages = buildMessages(input.messages);
  const plantIds = new Set(input.gardenSummary.plants.map((p) => p.id));
  const messageId = randomUUID();

  // Build the stream before sending headers so synchronous failures still return normal JSON errors.
  let stream: ReturnType<Anthropic["messages"]["stream"]>;
  try {
    const params = {
      model: MODEL,
      max_tokens: 4096,
      system: [
        { type: "text", text: MOSS_SYSTEM_PROMPT, cache_control: { type: "ephemeral" } },
        { type: "text", text: renderGardenContext(input.gardenSummary, input.today, input.timezone, input.locale) },
      ],
      messages,
      tools: [PROPOSE_CARE_LOG_TOOL],
      tool_choice: { type: "auto" }, // forced tool_choice (any/tool) returns 400 on this model
      output_config: { effort: "low" },
    } as unknown as Anthropic.MessageStreamParams;
    stream = getClient().messages.stream(params, { timeout: 120_000 });
  } catch (err) {
    throw mapSdkError(err) ?? err;
  }

  initSse(res);
  const stopPing = startPing(res);
  let clientGone = false;
  res.on("close", () => {
    if (!res.writableEnded) {
      clientGone = true;
      stream.abort();
    }
  });
  sendEvent(res, "start", { messageId, mock: false });

  stream.on("text", (delta: string) => sendEvent(res, "delta", { text: delta }));
  stream.on("contentBlock", (block: Anthropic.ContentBlock) => {
    if (block.type === "tool_use" && block.name === PROPOSE_CARE_LOG_TOOL.name) {
      const p = validateProposal(block.input, input.today, plantIds);
      if (p) sendEvent(res, "proposal", { toolUseId: block.id, input: p });
      else console.warn("[verdia] invalid propose_care_log input skipped:", JSON.stringify(block.input).slice(0, 200));
    }
  });

  try {
    const final = await stream.finalMessage();
    if (final.stop_reason === "refusal") {
      console.warn("[verdia] chat refusal, category:", final.stop_details?.category ?? null);
      sendEvent(res, "error", { code: "REFUSED", message: "Moss can't help with this one." });
    } else {
      const text = final.content
        .filter((b: Anthropic.ContentBlock): b is Anthropic.TextBlock => b.type === "text")
        .map((b: Anthropic.TextBlock) => b.text)
        .join("");
      const stopReason = final.stop_reason === "tool_use" || final.stop_reason === "max_tokens" ? final.stop_reason : "end_turn";
      sendEvent(res, "done", { stopReason, text, apiContent: final.content });
    }
  } catch (err) {
    if (!clientGone) {
      console.warn("[verdia] chat stream error:", err instanceof Error ? err.message : err);
      sendEvent(res, "error", chatErrorEvent(err));
    }
  } finally {
    stopPing();
    if (!res.writableEnded) res.end();
  }
}

