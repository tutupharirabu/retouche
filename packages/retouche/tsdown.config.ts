import babel from "@rolldown/plugin-babel";
import { esmExternalRequirePlugin } from "rolldown/plugins";
import { defineConfig, type UserConfig } from "tsdown";

import { REACT_COMPILER } from "./react-compiler.ts";

const LIBRARY: UserConfig = {
  deps: { neverBundle: ["react-dom", "vite", /^node:/] },
  dts: true,
  entry: {
    cli: "src/cli.ts",
    config: "src/rules/define-config.ts",
    index: "src/vue/retouche-vue.tsx",
    live: "src/live/retouche-live.tsx",
    "live-route": "src/server/live/route/live-route.ts",
    vite: "src/server/adapters/vite.ts",
  },
  format: "esm",
  platform: "neutral",
  plugins: [
    babel({ plugins: [REACT_COMPILER] }),
    // Base UI bundles use-sync-external-store, CommonJS that requires react.
    esmExternalRequirePlugin({ external: [/^react(?:$|\/)/u] }),
  ],
  inputOptions: {
    // @babel/parser names its entry in "main" alone, which a neutral build ignores.
    resolve: { mainFields: ["module", "main"] },
    onLog(level, log, handler) {
      const isDependencyDirective =
        log.code === "MODULE_LEVEL_DIRECTIVE" &&
        log.id?.includes("node_modules") === true;
      if (!isDependencyDirective) {
        handler(level, log);
      }
    },
  },
  treeshake: {
    moduleSideEffects: [{ sideEffects: false, test: /[\\/]bippy[\\/]/ }],
  },
};

export default defineConfig(LIBRARY);
