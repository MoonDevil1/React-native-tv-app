import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { copyLibmediaAssets, libmediaChunkPlugin } from "@vega/libmedia-engine/assets";

copyLibmediaAssets("public");

export default defineConfig({
  plugins: [react(), libmediaChunkPlugin()],
  optimizeDeps: { exclude: ["@libmedia/avplayer"] },
  clearScreen: false,
  server: { port: 1420, strictPort: true }
});
