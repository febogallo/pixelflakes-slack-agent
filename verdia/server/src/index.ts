import { loadConfig } from "./config.js";

// Load .env from the server dir or the monorepo root (Node 22+), without overriding real env vars.
for (const f of [".env", "../.env"]) {
  try {
    process.loadEnvFile(f);
  } catch {
    /* no such file */
  }
}

const config = loadConfig();
const { createApp } = await import("./app.js");
const app = createApp(config);

app.listen(config.port, () => {
  const mode = config.mock
    ? "MOCK mode (canned responses, no Anthropic calls)"
    : `LIVE mode (model ${config.model})`;
  console.log(`[verdia] server listening on http://localhost:${config.port}: ${mode}; weather: ${config.mockWeather ? "mock" : "live"}`);
});
