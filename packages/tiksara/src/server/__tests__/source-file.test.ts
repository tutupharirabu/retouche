// @vitest-environment node
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import {
  type ProjectRoots,
  resolveProjectRoots,
} from "../source/project-roots";
import { normalizeSourceFileName, readSourceFile } from "../source/source-file";
import { removeFolder } from "../voice/__tests__/platform";

const PAGE_SOURCE = [
  "export default function Page() {",
  "  return (",
  "    <main>",
  '      <Button label="Save" />',
  "    </main>",
  "  );",
  "}",
].join("\n");

let sandbox: string;
let roots: ProjectRoots;

function writeFile(path: string, content: string): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
}

async function read(fileName: string, line: number | null = null) {
  return await readSourceFile({ column: 4, fileName, line }, roots);
}

beforeAll(() => {
  sandbox = mkdtempSync(join(tmpdir(), "tiksara-source-"));
  const repo = join(sandbox, "repo");
  const app = join(repo, "apps", "web");
  mkdirSync(join(repo, ".git"), { recursive: true });
  writeFile(join(app, "app", "page.tsx"), PAGE_SOURCE);
  writeFile(join(app, "src", "App.tsx"), PAGE_SOURCE);
  writeFile(join(app, "tiksara.config.ts"), "export default {};\n");
  writeFile(join(app, "node_modules", "lib", "index.js"), "export {};");
  writeFile(join(app, ".env.local"), "SECRET=x");
  writeFile(join(sandbox, "outside.tsx"), "export const leaked = true;");
  symlinkSync(join(sandbox, "outside.tsx"), join(app, "src", "linked.tsx"));
  roots = resolveProjectRoots(app);
});

afterAll(() => {
  removeFolder(sandbox);
});

describe(resolveProjectRoots, () => {
  it("uses the nearest ancestor holding .git as the workspace", () => {
    expect(roots.workspaceRoot).toBe(dirname(dirname(roots.root)));
  });

  it.runIf(existsSync(tmpdir().toUpperCase()))(
    "reads files of a root typed in another case, where the file system ignores it",
    async () => {
      const outcome = await readSourceFile(
        { column: null, fileName: "src/App.tsx", line: null },
        resolveProjectRoots(roots.root.toUpperCase())
      );

      expect(outcome.ok && outcome.value.path).toBe("apps/web/src/App.tsx");
    }
  );
});

function rootsUnderHome(gitFolders: string[]): ProjectRoots {
  const home = join(sandbox, `home-${crypto.randomUUID()}`, "me");
  const app = join(home, "projects", "app");
  mkdirSync(app, { recursive: true });
  for (const folder of gitFolders) {
    mkdirSync(join(home, folder, ".git"), { recursive: true });
  }
  vi.stubEnv("HOME", home);
  vi.stubEnv("USERPROFILE", home);
  try {
    return resolveProjectRoots(app);
  } finally {
    vi.unstubAllEnvs();
  }
}

describe("resolveProjectRoots under a home folder that is a repository", () => {
  it("keeps the app as the workspace when the home folder holds .git", () => {
    const found = rootsUnderHome(["."]);

    expect(found.workspaceRoot).toBe(found.root);
  });

  it("keeps the app as the workspace when a folder above home holds .git", () => {
    const found = rootsUnderHome([".."]);

    expect(found.workspaceRoot).toBe(found.root);
  });

  it("still finds a repository between the app and the home folder", () => {
    const found = rootsUnderHome([".", "projects"]);

    expect(found.workspaceRoot).toBe(dirname(found.root));
  });
});

describe(normalizeSourceFileName, () => {
  it("keeps the drive of Windows paths from file URLs, Vite /@fs and URL pathnames", () => {
    expect(normalizeSourceFileName("/@fs/C:/repo/packages/ui/x.tsx")).toBe(
      "C:/repo/packages/ui/x.tsx"
    );
    expect(normalizeSourceFileName("/C:/repo/src/App.tsx")).toBe(
      "C:/repo/src/App.tsx"
    );
    expect(normalizeSourceFileName("file:///C:/My%20Repo/src/App.tsx")).toBe(
      "C:/My Repo/src/App.tsx"
    );
    expect(normalizeSourceFileName("file:///Users/me/src/App.tsx")).toBe(
      "/Users/me/src/App.tsx"
    );
  });
});

describe(readSourceFile, () => {
  it("resolves a Vite /src path and dev-server URLs against the app", async () => {
    const fromPath = await read("/src/App.tsx");
    const fromUrl = await read("http://localhost:5173/src/App.tsx?t=1700");
    expect(fromPath.ok && fromPath.value.path).toBe("apps/web/src/App.tsx");
    expect(fromUrl.ok && fromUrl.value.path).toBe("apps/web/src/App.tsx");
  });

  it("resolves module paths under a Vite base, the ones outside its root included", async () => {
    const names = [
      "/shop/src/App.tsx",
      `/shop/@fs/${roots.root.replaceAll("\\", "/").replace(/^\//, "")}/app/page.tsx`,
    ];
    const outcomes = await Promise.all(
      names.map(
        async (fileName) =>
          await readSourceFile(
            { column: null, fileName, line: null },
            roots,
            "/shop/"
          )
      )
    );

    expect(
      outcomes.map((outcome) => outcome.ok && outcome.value.path)
    ).toStrictEqual(["apps/web/src/App.tsx", "apps/web/app/page.tsx"]);
  });

  it("reads a file in a folder named with a #", async () => {
    writeFile(join(roots.root, "src", "C#", "App.tsx"), PAGE_SOURCE);
    const outcome = await read("/src/C#/App.tsx?t=1700");
    expect(outcome.ok && outcome.value.path).toBe("apps/web/src/C#/App.tsx");
  });
});

describe("readSourceFile on a file it finds", () => {
  it("returns the code and the lines of the element on the frame", async () => {
    const outcome = await read("app/page.tsx", 3);
    expect(outcome.ok && outcome.value.elementLines).toStrictEqual({
      end: 5,
      start: 3,
    });
    expect(outcome.ok && outcome.value.code).toBe(PAGE_SOURCE);
  });

  it("finds the config in whichever folder of the app holds it", async () => {
    const app = join(sandbox, "repo", "apps", "admin");
    const kept = "src/components/development-tools/tiksara.config.ts";
    writeFile(join(app, kept), "export default {};\n");
    writeFile(
      join(app, "node_modules", "lib", "tiksara.config.ts"),
      "export default { theirs: true };\n"
    );

    const outcome = await readSourceFile(
      { column: null, fileName: "tiksara.config.ts", line: null },
      resolveProjectRoots(app)
    );

    expect(outcome.ok && outcome.value.path).toBe(`apps/admin/${kept}`);
  });

  it("finds a bare file name in the folders above the app root, up to the workspace", async () => {
    const nested = resolveProjectRoots(join(roots.root, "src"));
    const outcome = await readSourceFile(
      { column: null, fileName: "tiksara.config.ts", line: null },
      nested
    );
    expect(outcome.ok && outcome.value.path).toBe("apps/web/tiksara.config.ts");
  });
});

describe("readSourceFile on files it cannot serve", () => {
  it("refuses ../ traversal out of the repository", async () => {
    const outcome = await read("../../../outside.tsx");
    expect(outcome).toMatchObject({ ok: false, status: 403 });
  });

  it("refuses an absolute path outside the repository", async () => {
    const outcome = await read(join(sandbox, "outside.tsx"));
    expect(outcome).toMatchObject({ ok: false, status: 403 });
  });

  it("refuses a symlink that escapes the repository", async () => {
    const outcome = await read("src/linked.tsx");
    expect(outcome).toMatchObject({ ok: false, status: 403 });
  });

  it("refuses files inside node_modules", async () => {
    const outcome = await read("node_modules/lib/index.js");
    expect(outcome).toMatchObject({ ok: false, status: 403 });
  });

  it("refuses files that are not source code", async () => {
    const outcome = await read(".env.local");
    expect(outcome).toMatchObject({ ok: false, status: 403 });
  });

  it("reports a missing file as not found", async () => {
    const outcome = await read("src/Missing.tsx");
    expect(outcome).toMatchObject({ ok: false, status: 404 });
  });
});
