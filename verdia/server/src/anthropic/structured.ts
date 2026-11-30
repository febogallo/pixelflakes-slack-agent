import type Anthropic from "@anthropic-ai/sdk";
import type { z } from "zod";
import { MODEL } from "../config.js";
import { ApiError, mapSdkError } from "../lib/errors.js";
import { getClient } from "./client.js";

export interface StructuredOptions<T> {
  system: string;
  userContent: Anthropic.ContentBlockParam[];
  schema: object;
  zod: z.ZodType<T>;
  effort: "low" | "medium";
  signal?: AbortSignal;
}

export async function callStructured<T>(opts: StructuredOptions<T>): Promise<{ data: T; latencyMs: number }> {
  const started = Date.now();
  let msg: Anthropic.Message;
  try {
    // output_config.format is cast defensively: if the installed SDK types lag behind the API, the params still compile.
    const params = {
      model: MODEL,
      max_tokens: 16000,
      system: opts.system,
      messages: [{ role: "user", content: opts.userContent }],
      output_config: { effort: opts.effort, format: { type: "json_schema", schema: opts.schema } },
    } as Anthropic.MessageCreateParamsNonStreaming;
    msg = await getClient().messages.create(params, { signal: opts.signal, timeout: 120_000 });
  } catch (err) {
    throw mapSdkError(err) ?? err;
  }

  if (msg.stop_reason === "refusal") {
    throw new ApiError(422, "REFUSED", "Moss can't help with this one.", { category: msg.stop_details?.category ?? null });
  }
  if (msg.stop_reason === "max_tokens") throw new ApiError(502, "UPSTREAM_INVALID", "The AI response was truncated.");

  const block = msg.content.find((b): b is Anthropic.TextBlock => b.type === "text");
  if (!block) throw new ApiError(502, "UPSTREAM_INVALID", "The AI response had no text content.");
  let json: unknown;
  try {
    json = JSON.parse(block.text);
  } catch {
    throw new ApiError(502, "UPSTREAM_INVALID", "The AI response was not valid JSON.");
  }
  const parsed = opts.zod.safeParse(json);
  if (!parsed.success) {
    console.warn("[verdia] model output failed validation:", parsed.error.issues.slice(0, 3));
    throw new ApiError(502, "UPSTREAM_INVALID", "The AI response did not match the expected format.");
  }
  return { data: parsed.data, latencyMs: Date.now() - started };
}

export function imageBlocks(images: Array<{ mediaType: string; data: string }>): Anthropic.ImageBlockParam[] {
  return images.map((img) => ({
    type: "image",
    source: { type: "base64", media_type: img.mediaType as "image/jpeg" | "image/png" | "image/webp", data: img.data },
  }));
}
