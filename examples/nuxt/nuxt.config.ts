import tailwindcss from "@tailwindcss/vite";
import { retouche } from "retouche-dev/vite";

export default defineNuxtConfig({
  compatibilityDate: "2026-12-01",
  css: ["~/assets/main.css"],
  vite: { plugins: [tailwindcss(), retouche()] },
});
