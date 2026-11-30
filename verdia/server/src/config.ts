export const MODEL = "claude-opus-5-5" as const;
export const VERSION = "0.1.0";

export interface Config {
  port: number;
  /** True when ANTHROPIC_API_KEY is missing or MOCK=1. */
  mock: boolean;
  mockWeather: boolean;
  mockLatencyMs: number;
  webOrigin: string;
  model: typeof MODEL;
  version: string;
  /** Per-IP limit for AI routes (requests per window). */
  rateLimitMax: number;
  rateLimitWindowMs: number;
  /** Absolute path of the built web app to serve, or null to auto-detect ../web/dist. */
  webDist: string | null;
  /** JSON body limit. */
  bodyLimit: string;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env, overrides: Partial<Config> = {}): Config {
  const hasKey = Boolean(env.ANTHROPIC_API_KEY && env.ANTHROPIC_API_KEY.trim());
  const latency = env.MOCK_LATENCY_MS !== undefined && env.MOCK_LATENCY_MS !== "" ? Number(env.MOCK_LATENCY_MS) : 600;
  return {
    port: Number(env.PORT) || 8787,
    mock: !hasKey || env.MOCK === "1",
    mockWeather: env.MOCK_WEATHER === "1" || env.NODE_ENV === "test",
    mockLatencyMs: Number.isFinite(latency) && latency >= 0 ? latency : 600,
    webOrigin: env.WEB_ORIGIN || "http://localhost:5173",
    model: MODEL,
    version: VERSION,
    rateLimitMax: 60,
    rateLimitWindowMs: 5 * 60 * 1000,
    webDist: null,
    bodyLimit: "12mb",
    ...overrides,
  };
}
