import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

const PACKAGES = "packages";
const MAX_FILES = 8;
const TEST_FILE = /\.test\.tsx?$/u;
const GENERIC_NAME = /^(?:utils?|helpers?)\./u;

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

const problems = sourceFolders().flatMap((folder) => structureProblems(folder));
for (const problem of problems) {
  console.error(problem);
}
process.exitCode = problems.length === 0 ? 0 : 1;
