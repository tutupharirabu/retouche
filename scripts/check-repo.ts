import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { z } from "zod";

const PACKAGES = "packages";
const MAX_FILES = 8;
const TEST_FILE = /\.test\.tsx?$/u;
const GENERIC_NAME = /^(?:utils?|helpers?)\./u;

const PACKAGE_MANIFEST = "packages/retouche/package.json";
const BABEL_7 = /^[\^~]?7\./u;
const manifestSchema = z.object({
  devDependencies: z.object({ "@babel/core": z.string() }),
});

function sourceFolders(): string[] {
  return readdirSync(PACKAGES)
    .map((name) => join(PACKAGES, name, "src"))
    .filter((folder) => existsSync(folder));
}

function isCountedFile(name: string): boolean {
  return !name.startsWith(".") && !TEST_FILE.test(name);
}

function structureProblems(folder: string): string[] {
  const entries = readdirSync(folder, { withFileTypes: true });
  const files = entries
    .filter((entry) => entry.isFile() && isCountedFile(entry.name))
    .map((entry) => entry.name);
  const genericNames = files
    .filter((name) => GENERIC_NAME.test(name))
    .map((name) => `${join(folder, name)}: name the file by its domain`);
  const crowded =
    files.length > MAX_FILES
      ? [
          `${folder}: ${files.length} files besides tests, at most ${MAX_FILES}: split into sub-folders`,
        ]
      : [];
  const nested = entries
    .filter((entry) => entry.isDirectory())
    .flatMap((entry) => structureProblems(join(folder, entry.name)));
  return [...genericNames, ...crowded, ...nested];
}

function manifestProblems(): string[] {
  const manifest = manifestSchema.parse(
    JSON.parse(readFileSync(PACKAGE_MANIFEST, "utf-8"))
  );
  const babel = manifest.devDependencies["@babel/core"];
  return BABEL_7.test(babel)
    ? []
    : [
        `${PACKAGE_MANIFEST}: @babel/core stays on 7: on Babel 8 the React Compiler skips every component with a destructured default`,
      ];
}

const problems = [
  ...sourceFolders().flatMap((folder) => structureProblems(folder)),
  ...manifestProblems(),
];
for (const problem of problems) {
  console.error(problem);
}
process.exitCode = problems.length === 0 ? 0 : 1;
