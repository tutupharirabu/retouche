import { defineConfig } from "oxlint";
import antiSlop from "ultracite/oxlint/anti-slop";
import core from "ultracite/oxlint/core";
import vitest from "ultracite/oxlint/vitest";
import vue from "ultracite/oxlint/vue";

const BROWSER_ONLY =
  "The overlay runs in the browser: share it through a pure module.";
const SERVER_ONLY =
  "The dev route runs in Node: share it through a pure module.";
const SHARED =
  "Pure code runs in the overlay and the dev route alike: take it as a parameter.";

const SRC = "packages/tiksara/src";
const PURE_FILES = [
  `${SRC}/{host,rules,source,voice}/**`,
  `${SRC}/{clock,element-markdown,protocol,theme}.ts`,
];
const TEST_FILES = ["**/*.test.ts", "**/*.test.tsx"];
const FIXTURE_FILES = [...TEST_FILES, "**/testing/**", "**/__tests__/**"];

function restrictedImports(
  patterns: { group: string[]; message: string }[]
): ["error", object] {
  return ["error", { patterns }];
}

const NODE_IMPORTS = ["node:*"];
const SERVER_IMPORTS = ["**/server/**"];
const CLIENT_IMPORTS = ["**/client/**"];
const RUNTIME_GLOBALS = [
  "document",
  "localStorage",
  "location",
  "navigator",
  "process",
  "sessionStorage",
  "window",
];

export default defineConfig({
  extends: [core, vue, antiSlop],
  ignorePatterns: ["examples/**"],
  options: { typeAware: true },
  overrides: [
    {
      files: [`${SRC}/client/**`],
      rules: {
        "no-restricted-imports": restrictedImports([
          { group: [...NODE_IMPORTS, ...SERVER_IMPORTS], message: SERVER_ONLY },
        ]),
      },
    },
    {
      files: [`${SRC}/server/**`],
      rules: {
        "no-restricted-imports": restrictedImports([
          { group: CLIENT_IMPORTS, message: BROWSER_ONLY },
        ]),
      },
    },
    {
      files: PURE_FILES,
      rules: {
        "no-restricted-globals": [
          "error",
          ...RUNTIME_GLOBALS.map((name) => ({ message: SHARED, name })),
        ],
        "no-restricted-imports": restrictedImports([
          {
            group: [...NODE_IMPORTS, ...SERVER_IMPORTS, ...CLIENT_IMPORTS],
            message: SHARED,
          },
        ]),
      },
    },
    {
      files: FIXTURE_FILES,
      rules: {
        "no-restricted-globals": "off",
        "no-restricted-imports": "off",
      },
    },
    {
      files: ["**/*.tsx"],
      rules: { "typescript/explicit-module-boundary-types": "off" },
    },
    ...(vitest.overrides ?? []),
    {
      files: TEST_FILES,
      plugins: ["vitest"],
      rules: {
        "no-restricted-imports": "off",
        "require-await": "off",
        "typescript/no-non-null-assertion": "off",
        "vitest/max-expects": "off",
        "vitest/require-top-level-describe": "off",
      },
    },
    {
      // Where printing is the job: scripts, what the terminal and the page's console are told, and the app's own logs held quiet.
      files: [
        "scripts/**",
        `${SRC}/client/testing/jsdom-setup.ts`,
        `${SRC}/vue/tiksara.tsx`,
        `${SRC}/server/handler.ts`,
      ],
      rules: { "no-console": "off" },
    },
    {
      files: ["packages/tiksara/src/server/deferred.ts"],
      rules: { "promise/avoid-new": "off" },
    },
  ],
  rules: {
    "func-style": "off",
    "import/consistent-type-specifier-style": "off",
    "import/export": "error",
    "import/named": "error",
    "import/no-anonymous-default-export": "error",
    "import/no-commonjs": "error",
    "import/no-dynamic-require": "error",
    "jsx-a11y/prefer-tag-over-role": "off",
    "max-depth": ["error", { max: 3 }],
    "max-lines": [
      "error",
      { max: 400, skipBlankLines: true, skipComments: true },
    ],
    "max-lines-per-function": [
      "error",
      { IIFEs: true, max: 50, skipBlankLines: true, skipComments: true },
    ],
    "max-params": ["error", { max: 3 }],
    "no-await-in-loop": "off",
    "no-console": "error",
    "no-empty-function": ["error", { allow: ["arrowFunctions"] }],
    "no-implicit-coercion": "error",
    "no-nested-ternary": "error",
    "no-plusplus": "off",
    "no-use-before-define": ["error", { functions: false }],
    "no-useless-assignment": "error",
    "no-warning-comments": [
      "error",
      {
        location: "start",
        terms: ["todo", "fixme", "xxx", "oxlint-disable", "eslint-disable"],
      },
    ],
    "prefer-arrow-callback": ["error", { allowNamedFunctions: true }],
    "prefer-destructuring": "off",
    "promise/catch-or-return": "error",
    "promise/no-return-in-finally": "error",
    "require-unicode-regexp": "off",
    "sort-keys": "off",
    "typescript/ban-ts-comment": [
      "error",
      { "ts-expect-error": true, "ts-ignore": true, "ts-nocheck": true },
    ],
    "typescript/consistent-return": "off",
    "typescript/consistent-type-assertions": [
      "error",
      { assertionStyle: "never" },
    ],
    "typescript/explicit-module-boundary-types": "error",
    "typescript/no-deprecated": [
      "error",
      {
        allow: [
          // The only copy left on a plain http host, where navigator.clipboard is missing.
          { from: "lib", name: "execCommand" },
          { from: "lib", name: "keyCode" },
        ],
      },
    ],
    "typescript/no-generated-empty-object-type": "error",
    "typescript/no-require-imports": "error",
    "typescript/no-restricted-types": [
      "error",
      { types: { ReturnType: "Name the type instead." } },
    ],
    "typescript/no-unnecessary-condition": "error",
    // An empty string, a zero and a missing value each say which one they mean.
    "typescript/strict-boolean-expressions": [
      "error",
      {
        allowAny: false,
        allowNullableBoolean: false,
        allowNullableNumber: false,
        allowNullableObject: true,
        allowNullableString: false,
        allowNumber: false,
        allowString: false,
      },
    ],
    "typescript/no-unsafe-enum-assignment": "error",
    "typescript/prefer-optional-chain": "error",
    "typescript/switch-exhaustiveness-check": [
      "error",
      {
        allowDefaultCaseForExhaustiveSwitch: false,
        requireDefaultForNonUnion: true,
      },
    ],
    "unicorn/explicit-length-check": "error",
    "unicorn/import-style": "off",
    "unicorn/no-immediate-mutation": "error",
    "unicorn/no-process-exit": "error",
    "unicorn/no-useless-iterator-to-array": "error",
    "unicorn/prefer-number-coercion": "off",
    "unicorn/prefer-string-raw": "error",
    "unicorn/prefer-top-level-await": "error",
  },
});
