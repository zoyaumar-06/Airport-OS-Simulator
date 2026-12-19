import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// /exec and /state go to the C++ server, so the browser needs no CORS code.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/exec": "http://127.0.0.1:8080",
      "/state": "http://127.0.0.1:8080",
    },
  },
});
