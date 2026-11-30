import type { Request, Response } from "express";
import { randomUUID } from "node:crypto";
import type { Config } from "../config.js";
import { initSse, sendEvent, startPing } from "../lib/sse.js";
import type { ChatRequest } from "../schemas/requests.js";
import type { ProposeCareLogInput } from "../schemas/types.js";
import { scenarioOf, sleep } from "./scenarios.js";

const WATER_RE = /water|watered|regu[eé]|regad/i;
let toolCounter = 0;

function chunk(text: string, parts = 6): string[] {
  const words = text.split(/(?<=\s)/);
  const size = Math.max(1, Math.ceil(words.length / parts));
  const out: string[] = [];
  for (let i = 0; i < words.length; i += size) out.push(words.slice(i, i + size).join(""));
  return out;
}

export async function mockChat(req: Request, res: Response, input: ChatRequest, config: Config) {
  const scenario = scenarioOf(req);
  const es = input.locale === "es";
  const last = input.messages[input.messages.length - 1]!;
  const lastText = last.role === "user" ? last.text : "";
  const plants = input.gardenSummary.plants;

  initSse(res);
  const stopPing = startPing(res);
  let gone = false;
  res.on("close", () => {
    if (!res.writableEnded) gone = true;
  });
  const messageId = randomUUID();
  sendEvent(res, "start", { messageId, mock: true });

  try {
    if (config.mockLatencyMs > 0) await sleep(Math.min(config.mockLatencyMs, 300));
    if (scenario === "refusal") {
      sendEvent(res, "error", { code: "REFUSED", message: "Moss can't help with this one." });
      return;
    }
    if (scenario === "upstream_error" || scenario === "invalid") {
      sendEvent(res, "error", { code: "UPSTREAM_ERROR", message: "The AI service returned an error. Please try again." });
      return;
    }

    let proposal: { toolUseId: string; input: ProposeCareLogInput } | null = null;
    let text: string;
    if (WATER_RE.test(lastText) && plants.length > 0) {
      const lower = lastText.toLowerCase();
      const plant =
        plants.find((p) => lower.includes(p.nickname.toLowerCase()) || lower.includes(p.commonName.toLowerCase())) ?? plants[0]!;
      toolCounter += 1;
      proposal = {
        toolUseId: `toolu_mock_${toolCounter}`,
        input: {
          plantId: plant.id,
          careType: "water",
          date: input.today,
          note: null,
          summary: es ? `Has regado a ${plant.nickname} hoy` : `Watered ${plant.nickname} today`,
        },
      };
      text = es
        ? `¡Genial! Voy a proponerte apuntar el riego de ${plant.nickname}. Toca Confirmar para guardarlo.`
        : `Nice work! I'll propose logging the watering for ${plant.nickname}. Tap Confirm to save it.`;
    } else {
      text = es
        ? "¡Hola! Soy Moss. Cuéntame qué le pasa a tu planta o qué has hecho hoy por tu jardín y te echo una mano."
        : "Hi, I'm Moss! Tell me what's up with your plants or what you did in the garden today and I'll help out.";
    }

    const delay = config.mockLatencyMs === 0 ? 0 : 20;
    for (const part of chunk(text)) {
      if (gone) return;
      sendEvent(res, "delta", { text: part });
      if (delay) await sleep(delay);
    }
    const apiContent: unknown[] = [{ type: "text", text }];
    if (proposal) {
      sendEvent(res, "proposal", proposal);
      apiContent.push({ type: "tool_use", id: proposal.toolUseId, name: "propose_care_log", input: proposal.input });
    }
    sendEvent(res, "done", { stopReason: proposal ? "tool_use" : "end_turn", text, apiContent });
  } finally {
    stopPing();
    if (!res.writableEnded) res.end();
  }
}
