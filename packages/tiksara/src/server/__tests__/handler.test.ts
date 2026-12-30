// @vitest-environment node
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { version } from "../../../package.json";
import {
  EDITORS,
  REQUEST_HEADER,
  ROUTE_BASE,
  statusSchema,
} from "../../protocol";
import { createRouteHandler } from "../handler";
import type { RouteEnv, ServerOptions } from "../options";
import { removeFolder } from "../voice/__tests__/platform";
import { PAIR_TOKEN } from "./route-pairing";

const ORIGIN = "http://localhost:3000";

const sandbox = mkdtempSync(join(tmpdir(), "tiksara-handler-"));

function routeRequest(path: string, init: RequestInit = {}): Request {
  const headers = new Headers(init.headers);
  if (!headers.has(REQUEST_HEADER)) {
    headers.set(REQUEST_HEADER, PAIR_TOKEN);
  }
  if (!headers.has("sec-fetch-site")) {
    headers.set("sec-fetch-site", "same-origin");
  }
  return new Request(`${ORIGIN}${ROUTE_BASE}${path}`, { ...init, headers });
}

beforeAll(() => {
  execFileSync("git", ["init", "--quiet"], { cwd: sandbox });
  mkdirSync(join(sandbox, "src"));
  writeFileSync(
    join(sandbox, "src", "Hero.tsx"),
    'export const Hero = () => (\n  <Text className="text-lg">Hi</Text>\n);\n'
  );
});

afterAll(() => {
  removeFolder(sandbox);
});

describe("request guard", () => {
  const handler = createRouteHandler({ root: sandbox }, {});

  it("rejects requests without the Tiksara header", async () => {
    const response = await handler(
      new Request(`${ORIGIN}${ROUTE_BASE}/status`)
    );
    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toHaveProperty("error");
  });

  it("rejects cross-site browser requests", async () => {
    const response = await handler(
      routeRequest("/status", { headers: { "sec-fetch-site": "cross-site" } })
    );
    expect(response.status).toBe(403);
  });

  it("rejects a non-browser caller on a loopback Host that omits Sec-Fetch-Site", async () => {
    const response = await handler(
      new Request(`${ORIGIN}${ROUTE_BASE}/source?file=src/Hero.tsx`, {
        headers: { host: "localhost:3000", [REQUEST_HEADER]: "1" },
      })
    );
    expect(response.status).toBe(403);
  });

  it("rejects a rebound hostname even when it looks same-origin", async () => {
    const response = await handler(
      new Request(`http://evil.test:3000${ROUTE_BASE}/status`, {
        headers: { [REQUEST_HEADER]: "1", "sec-fetch-site": "same-origin" },
      })
    );
    expect(response.status).toBe(403);
  });
});

async function statusOn(
  origin: string,
  env: RouteEnv,
  options: ServerOptions = {}
): Promise<number> {
  const handler = createRouteHandler({ ...options, root: sandbox }, env);
  const response = await handler(
    new Request(`${origin}${ROUTE_BASE}/status`, {
      headers: { [REQUEST_HEADER]: PAIR_TOKEN },
    })
  );
  return response.status;
}

describe("dev hostnames besides localhost", () => {
  it("answers every name TIKSARA_HOSTS lists, comma-separated, and no other", async () => {
    const env = { TIKSARA_HOSTS: "app.test, Admin.Test" };

    await expect(statusOn("http://app.test:3000", env)).resolves.toBe(200);
    await expect(statusOn("http://admin.test:3000", env)).resolves.toBe(200);
    await expect(statusOn("http://other.test:3000", env)).resolves.toBe(403);
  });

  it("answers a name copied with its scheme and port", async () => {
    const env = { TIKSARA_HOSTS: "http://app.test:5173/" };

    await expect(statusOn("http://app.test:5173", env)).resolves.toBe(200);
  });

  it("answers the subdomains of a name written as a Vite or wildcard hostname", async () => {
    const options = { allowedHosts: [".vite.test", "*.shop.test"] };

    await expect(statusOn("http://vite.test", {}, options)).resolves.toBe(200);
    await expect(statusOn("http://a.vite.test", {}, options)).resolves.toBe(
      200
    );
    await expect(statusOn("http://a.shop.test", {}, options)).resolves.toBe(
      200
    );
    await expect(statusOn("http://shop.test", {}, options)).resolves.toBe(403);
    await expect(statusOn("http://avite.test", {}, options)).resolves.toBe(403);
  });

  it("answers the team's names in allowedHosts and a developer's own in TIKSARA_HOSTS", async () => {
    const env = { TIKSARA_HOSTS: "mine.test" };
    const options = { allowedHosts: ["team.test"] };

    await expect(statusOn("http://team.test", env, options)).resolves.toBe(200);
    await expect(statusOn("http://mine.test", env, options)).resolves.toBe(200);
  });

  it("names the refused hostname and where to add it", async () => {
    const handler = createRouteHandler({ root: sandbox }, {});
    const response = await handler(
      new Request(`http://app.test:3000${ROUTE_BASE}/status`, {
        headers: { [REQUEST_HEADER]: PAIR_TOKEN },
      })
    );

    await expect(response.json()).resolves.toStrictEqual({
      error:
        "Tiksara does not answer on app.test. Add it to TIKSARA_HOSTS or allowedHosts.",
    });
  });

  it.each(["my app.test", "*", "**.app.test"])(
    "refuses to start on %s, which it cannot match",
    (name) => {
      expect(() =>
        createRouteHandler({ root: sandbox }, { TIKSARA_HOSTS: name })
      ).toThrow(`Tiksara cannot read "${name}" as a hostname`);
    }
  );
});

describe("the editor code opens in", () => {
  it.each(EDITORS)(
    "opens code in %s when TIKSARA_EDITOR names it",
    async (editor) => {
      const handler = createRouteHandler(
        { root: sandbox },
        { TIKSARA_EDITOR: ` ${editor.toUpperCase()} ` }
      );
      const response = await handler(routeRequest("/status"));

      expect(statusSchema.parse(await response.json()).editor).toBe(editor);
    }
  );

  it("refuses to start on an editor it cannot open, naming the ones it can", () => {
    expect(() =>
      createRouteHandler({ root: sandbox }, { TIKSARA_EDITOR: "code" })
    ).toThrow(
      'Tiksara cannot open code in "code": set TIKSARA_EDITOR to cursor, vscode, webstorm, windsurf, zed.'
    );
  });
});

describe("route endpoints", () => {
  it("reports the editor, the coding agents installed and its own release", async () => {
    const missing = join(sandbox, "missing-agent");
    const handler = createRouteHandler(
      { root: sandbox },
      {
        TIKSARA_CLAUDE_PATH: missing,
        TIKSARA_CODEX_PATH: missing,
        TIKSARA_MASTRACODE_PATH: missing,
        TIKSARA_OMP_PATH: missing,
        TIKSARA_EDITOR: "cursor",
      }
    );
    const response = await handler(routeRequest("/status"));
    expect(response.headers.get("cache-control")).toBe("no-store");
    await expect(response.json()).resolves.toStrictEqual({
      agents: [],
      catalog: [],
      editor: "cursor",
      follow: null,
      isListing: false,
      marker: "tiksara",
      transcribers: [],
      version,
    });
  });

  it("reads a call site's file with the JSX element marked", async () => {
    const handler = createRouteHandler({ root: sandbox }, {});
    const response = await handler(
      routeRequest("/source?file=src/Hero.tsx&line=2&column=2")
    );
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      elementLines: { end: 2, start: 2 },
      line: 2,
      path: "src/Hero.tsx",
    });
  });

  it("refuses other methods", async () => {
    const handler = createRouteHandler({ root: sandbox }, {});
    const response = await handler(routeRequest("/status", { method: "POST" }));
    expect(response.status).toBe(405);
  });

  it("answers unknown endpoints with a JSON 404", async () => {
    const handler = createRouteHandler({ root: sandbox }, {});
    const response = await handler(routeRequest("/unknown"));
    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toHaveProperty("error");
  });
});

describe("voice options", () => {
  it("fails at startup on voice agents that share a name or take a built-in's", () => {
    const endpoint = {
      baseUrl: "http://127.0.0.1:11434/v1",
      kind: "endpoint",
      model: "llama3.2",
      name: "Ollama",
    } as const;
    expect(() =>
      createRouteHandler(
        { root: sandbox, voice: { agents: [endpoint, endpoint] } },
        {}
      )
    ).toThrow(Error);
    expect(() =>
      createRouteHandler(
        {
          root: sandbox,
          voice: { agents: [{ ...endpoint, name: "Claude" }] },
        },
        {}
      )
    ).toThrow(Error);
  });

  it("fails at startup on a transcriber without a usable address", () => {
    expect(() =>
      createRouteHandler(
        {
          root: sandbox,
          voice: {
            transcriber: { baseUrl: "not a url", model: "m", name: "Nova" },
          },
        },
        {}
      )
    ).toThrow(Error);
  });
});
