import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { nodePolyfills } from "vite-plugin-node-polyfills";

export default defineConfig({
  plugins: [
    react(),
    nodePolyfills({
      globals: { Buffer: true, global: true, process: true },
    }),
  ],
  resolve: {
    alias: {
      crypto: fileURLToPath(new URL("./src/crypto-shim.js", import.meta.url)),
    },
  },
  optimizeDeps: {
    esbuildOptions: { target: "esnext" },
  },
  build: { target: "esnext" },
  server: { host: "0.0.0.0", port: 5173 },
});
