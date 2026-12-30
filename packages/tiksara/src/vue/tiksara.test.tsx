import { afterEach, describe, expect, it, vi } from "vitest";

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "../client/testing/dom";
import { config, overlay } from "../client/testing/layer-page";
import { mountTiksara } from "./tiksara";

const OVERLAY_LOAD_MS = 300;

let unmountOverlay: (() => void) | null = null;

afterEach(() => {
  unmountOverlay?.();
  unmountOverlay = null;
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function visit(url: string): void {
  vi.stubGlobal("location", new URL(url));
}

function showOverlay(props: Parameters<typeof mountTiksara>[0]): void {
  unmountOverlay = mountTiksara(props);
}

describe("An overlay that crashes", () => {
  it("leaves the app on the page and says how to bring the overlay back", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const crash = new Error("broken overlay");
    const broken = {
      ...config,
      get components(): string[] {
        throw crash;
      },
    };
    visit("http://localhost:5173/");
    render(() => <main>The app</main>);
    showOverlay({ config: broken });

    await expect(screen.findByRole("status")).resolves.toHaveProperty(
      "textContent",
      "Tiksara crashed. Reload the page to bring it back."
    );
    expect(screen.getByRole("main").textContent).toBe("The app");
    expect(
      logged.mock.calls.filter(([message]) =>
        String(message).startsWith("[tiksara]")
      )
    ).toStrictEqual([["[tiksara] The overlay crashed.", crash]]);
  });
});

describe("Where the overlay shows", () => {
  it.each([
    "http://localhost:5173/",
    "http://app.localhost:3000/",
    "http://127.0.0.1:5173/",
    "http://[::1]:5173/",
  ])("shows on a dev server at %s", async (url) => {
    visit(url);
    showOverlay({ config });

    await expect(waitFor(overlay)).resolves.toBeInstanceOf(HTMLElement);
  });

  it("stays hidden on any other host, so a development build served elsewhere shows nothing", async () => {
    visit("https://staging.example.com/");
    showOverlay({ config });

    await expect(
      waitFor(overlay, { timeout: OVERLAY_LOAD_MS })
    ).rejects.toThrow("The overlay is not mounted");
  });

  it("shows on any host when the app asks for it", async () => {
    visit("https://staging.example.com/");
    showOverlay({ anyHost: true, config });

    await expect(waitFor(overlay)).resolves.toBeInstanceOf(HTMLElement);
  });
});

describe("A config the overlay cannot read", () => {
  it("says so in the toolbar and lists the problem in the panel", async () => {
    visit("http://localhost:5173/");
    showOverlay({ config: { components: "Text" } });
    const panel = await waitFor(overlay);

    await fireEvent.click(
      within(panel).getByRole("button", { name: "Config error" })
    );

    await expect(
      within(panel).findByText("tiksara.config is invalid")
    ).resolves.toBeTruthy();
  });
});

describe("Taking the overlay off the page", () => {
  it("removes the overlay and its host when the returned function is called", async () => {
    visit("http://localhost:5173/");
    showOverlay({ config });
    await waitFor(overlay);

    unmountOverlay?.();
    unmountOverlay = null;

    expect(document.querySelector("[data-tiksara]")).toBeNull();
    expect(() => overlay()).toThrow("The overlay is not mounted");
  });
});
