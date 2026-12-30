// @vitest-environment node
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { appEnvs } from "../options";
import { removeFolder } from "../voice/__tests__/platform";

let project: string;

beforeEach(() => {
  project = mkdtempSync(join(tmpdir(), "tiksara-options-"));
});

afterEach(() => {
  removeFolder(project);
});

describe("the environment the route and its agents run in", () => {
  it("starts beside a Python virtual environment kept in a folder named .env", () => {
    mkdirSync(join(project, ".env"));
    writeFileSync(join(project, ".env.local"), "DATABASE_URL=secret\n");

    const { spawnEnv } = appEnvs(
      { DATABASE_URL: "secret", LANG: "en" },
      { folders: [project], mode: "development" },
      {}
    );

    expect(spawnEnv).toStrictEqual({ LANG: "en" });
  });

  it("keeps the search path Windows names Path, so installed agents are found", () => {
    const { env, spawnEnv } = appEnvs(
      { Path: String.raw`C:\bin` },
      { folders: [project], mode: "development" },
      {}
    );

    expect(env).toStrictEqual({ PATH: String.raw`C:\bin` });
    expect(spawnEnv).toStrictEqual({ PATH: String.raw`C:\bin` });
  });
});
