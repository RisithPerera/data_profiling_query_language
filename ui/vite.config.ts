import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Development: `npm run dev` serves the UI on http://localhost:5173 and forwards /api to the Java server
// on port 8080 (start it with `java -jar target/metaserve.jar serve`).
// Production: `npm run build` writes static files to ui/dist; Maven copies them into the JAR.
export default defineConfig({
  plugins: [react()],
  css: {
    // styles.cardHead instead of styles["card-head"]
    modules: { localsConvention: "camelCaseOnly" },
  },
  server: {
    proxy: { "/api": "http://localhost:8080" },
  },
});
