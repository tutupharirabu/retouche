import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const CLI = join(import.meta.dirname, "cli.ts");

function runCli(...args: string[]) {
  return spawnSync("bun", [CLI, ...args], { encoding: "utf-8" });
}

function runPrompt(...args: string[]) {
  return runCli("prompt", ...args);
}

describe("tiksara prompt", () => {
  it("has the agent install the latest Tiksara from npm by default, so running it again upgrades", () => {
    const run = runPrompt();

    expect(run.status).toBe(0);
    expect(run.stdout).toContain("npm install -D tiksara@latest");
    expect(run.stdout).not.toContain(".tgz");
    expect(run.stdout).not.toContain("{{TIKSARA_PACKAGE}}");
  });

  it("has the agent install Tiksara from the tarball URL it is given", () => {
    const tarball = "https://tiksara.example/tiksara.tgz";
    const run = runPrompt(tarball);

    expect(run.status).toBe(0);
    expect(run.stdout).toContain(tarball);
    expect(run.stdout).not.toContain("packages/tiksara/tiksara.tgz");
  });

  it("refuses a tarball location that is not a web URL", () => {
    const run = runPrompt("tiksara.example/tiksara.tgz");

    expect(run.status).toBe(1);
    expect(run.stdout).toBe("");
  });
});

function runCode(folder: string, ...args: string[]) {
  return spawnSync("bun", [CLI, "code", ...args], {
    cwd: folder,
    encoding: "utf-8",
  });
}

describe("tiksara code", () => {
  it("writes the source of the app's elements, in a folder it makes", () => {
    const folder = mkdtempSync(join(tmpdir(), "tiksara-code-cli-"));
    writeFileSync(
      join(folder, "page.tsx"),
      "export const Page = () => <main />;\n"
    );

    const run = runCode(folder, ".tiksara/code.json");

    expect(run.status).toBe(0);
    expect(run.stdout).toContain("1 elements to .tiksara/code.json");
    expect(readFileSync(join(folder, ".tiksara/code.json"), "utf-8")).toContain(
      "<main />"
    );
  });

  it("fails the build where there is no source to read", () => {
    const folder = mkdtempSync(join(tmpdir(), "tiksara-code-cli-"));

    expect(runCode(folder, "code.json").status).toBe(1);
  });

  it("asks for the file to write", () => {
    const folder = mkdtempSync(join(tmpdir(), "tiksara-code-cli-"));

    const run = runCode(folder);

    expect(run.status).toBe(1);
    expect(run.stderr).toContain("Usage: tiksara code <file>");
    expect(existsSync(join(folder, "code.json"))).toBeFalsy();
  });
});

describe("tiksara help", () => {
  it.each([["--help"], ["help"], ["prompt", "--help"], ["next", "--help"]])(
    "prints the usage and succeeds for %s",
    (...args) => {
      const run = runCli(...args);

      expect(run.status).toBe(0);
      expect(run.stdout).toContain("Usage: tiksara");
      expect(run.stderr).toBe("");
    }
  );

  it("names a command it does not know", () => {
    const run = runCli("setup");

    expect(run.status).toBe(1);
    expect(run.stdout).toBe("");
    expect(run.stderr).toContain("Unknown command: setup");
  });
});
