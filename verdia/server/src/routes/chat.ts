import { Router } from "express";
import type { Config } from "../config.js";
import { streamChat } from "../anthropic/chat.js";
import { asyncHandler } from "../lib/errors.js";
import { validateBody } from "../lib/validate.js";
import { mockChat } from "../mock/chat.js";
import { ChatRequest } from "../schemas/requests.js";

export function chatRouter(config: Config) {
  const r = Router();
  r.post(
    "/chat",
    validateBody(ChatRequest),
    asyncHandler(async (req, res) => {
      const input = res.locals.input as ChatRequest;
      if (config.mock) await mockChat(req, res, input, config);
      else await streamChat(req, res, input, config);
    }),
  );
  return r;
}
