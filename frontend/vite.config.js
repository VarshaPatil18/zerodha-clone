import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // In development the API runs separately. In production both share one address.
  server: { port: 5173, proxy: { "/api": "http://localhost:3002" } },
});
