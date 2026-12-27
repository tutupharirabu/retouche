import tailwindcss from "@tailwindcss/vite";
import vue from "@vitejs/plugin-vue";
import { retouche } from "retouche-dev/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [vue(), tailwindcss(), retouche()],
});
