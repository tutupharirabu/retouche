import tailwindcss from "@tailwindcss/vite";
import { tiksara } from "tiksara/vite";

export default defineNuxtConfig({
  compatibilityDate: "2026-12-01",
  css: ["~/assets/main.css"],
  vite: { plugins: [tailwindcss(), tiksara()] },
});
