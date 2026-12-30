import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { ROUTE_BASE } from "../../protocol";
import type { SourceRequest } from "../route/dev-route";
import { fireEvent, render, screen, waitFor } from "../testing/dom";
import { serveDevRoute } from "../testing/layer-page";
import { network } from "../testing/network";
import { CodePanel, EDITOR_NAME } from "./code-panel";
import type { CodeMarks } from "./source-reading";

const marks: CodeMarks = { change: "removed", scope: "element", tokens: [] };

const request: SourceRequest = {
  column: 0,
  fileName: "/src/pricing.tsx",
  line: 1,
};

function open(source: SourceRequest) {
  render(() => <CodePanel editor="vscode" marks={marks} request={source} />);
}

describe("the code while the dev server is stopped", () => {
  it("says what to do, and shows once the reader comes back to a running server", async () => {
    network.use(http.all(`${ROUTE_BASE}/*`, () => HttpResponse.error()));
    open(request);
    await screen.findByText(/dev server didn’t answer/);

    serveDevRoute();
    await fireEvent.focus(window);

    await waitFor(() => {
      expect(screen.queryByText(/dev server didn’t answer/)).toBeNull();
    });
    await expect(
      screen.findByRole("link", { name: EDITOR_NAME })
    ).resolves.toBeTruthy();
  });
});
