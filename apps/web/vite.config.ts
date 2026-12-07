import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules")) {
            if (
              id.includes("react-router-dom") ||
              id.includes("/react-dom/") ||
              id.includes("/react/")
            ) {
              return "react-vendor";
            }
            if (
              id.includes("@tanstack/react-query") ||
              id.includes("axios") ||
              id.includes("zustand")
            ) {
              return "state-vendor";
            }
            if (id.includes("socket.io-client") || id.includes("engine.io-client")) {
              return "realtime-vendor";
            }
            if (id.includes("lucide-react")) {
              return "icons-vendor";
            }
          }
          return undefined;
        },
      },
    },
  },
  server: {
    port: 5173,
    host: true,
    proxy: {
      "/api": {
        target: "http://localhost:4000",
        changeOrigin: true,
      },
      "/socket.io": {
        target: "http://localhost:4000",
        changeOrigin: true,
        ws: true,
      },
    },
  },
  preview: {
    port: 4173,
    host: true,
  },
});
