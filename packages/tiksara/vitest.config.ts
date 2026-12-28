import babel from "@rolldown/plugin-babel";
import vueJsx from "@vue/babel-plugin-jsx";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [babel({ plugins: [vueJsx] })],
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
    maxWorkers: 4,
    setupFiles: ["src/client/testing/jsdom-setup.ts"],
    testTimeout: 20_000,
  },
});
