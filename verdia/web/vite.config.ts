/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    proxy: {
      // SSE-safe: plain passthrough, no response buffering/compression rewrite.
      "/api": { target: "http://localhost:8787", changeOrigin: true },
    },
  },
  preview: {
    port: 4173,
    proxy: { "/api": { target: "http://localhost:8787", changeOrigin: true } },
  },
  build: { target: "es2022", sourcemap: false },
  test: {
    environment: "node",
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.test.ts"],
  },
});
