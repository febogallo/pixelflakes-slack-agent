import cors from "cors";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadConfig, type Config } from "./config.js";
import { errorHandler } from "./lib/errors.js";
import { apiRouter } from "./routes/index.js";

export function createApp(config: Config = loadConfig()) {
  const app = express();
  app.disable("x-powered-by");
  app.use(cors({ origin: config.webOrigin }));
  app.use(express.json({ limit: config.bodyLimit }));
  app.use("/api", apiRouter(config));

  // Serve the built web app (if present) with SPA fallback for non-/api GETs.
  const here = path.dirname(fileURLToPath(import.meta.url));
  const dist = config.webDist ?? path.resolve(here, "../../web/dist");
  if (fs.existsSync(path.join(dist, "index.html"))) {
    app.use(express.static(dist));
    app.get(/^\/(?!api(\/|$)).*/, (_req, res) => res.sendFile(path.join(dist, "index.html")));
  }

  app.use(errorHandler);
  return app;
}
