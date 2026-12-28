import tailwindcss from "@tailwindcss/vite";
import vue from "@vitejs/plugin-vue";
import { tiksara } from "tiksara/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [vue(), tailwindcss(), tiksara()],
});
