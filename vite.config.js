import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("firebase")) {
            return "firebase";
          }

          if (
            id.includes("react") ||
            id.includes("scheduler") ||
            id.includes("react-router")
          ) {
            return "react";
          }

          return null;
        },
      },
    },
  },
});
