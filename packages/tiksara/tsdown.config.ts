import babel from "@rolldown/plugin-babel";
import vueJsx from "@vue/babel-plugin-jsx";
import { defineConfig, type UserConfig } from "tsdown";

const LIBRARY: UserConfig = {
  deps: { neverBundle: ["vite", "vue", /^node:/] },
  dts: true,
  entry: {
    cli: "src/cli.ts",
    config: "src/rules/define-config.ts",
    index: "src/vue/tiksara.tsx",
    vite: "src/server/adapters/vite.ts",
  },
  format: "esm",
  // The overlay's font ships inside the bundle: no request, no host setup.
  loader: { ".woff2": "dataurl" },
  platform: "neutral",
  plugins: [babel({ plugins: [vueJsx] })],
  inputOptions: {
    onLog(level, log, handler) {
      const isDependencyDirective =
        log.code === "MODULE_LEVEL_DIRECTIVE" &&
        log.id?.includes("node_modules") === true;
      if (!isDependencyDirective) {
        handler(level, log);
      }
    },
  },
};

export default defineConfig(LIBRARY);
