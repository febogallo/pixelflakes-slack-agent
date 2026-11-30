import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["test/**/*.test.ts"],
    env: {
      MOCK: "1",
      MOCK_WEATHER: "1",
      MOCK_LATENCY_MS: "0",
      NODE_ENV: "test",
    },
  },
});
