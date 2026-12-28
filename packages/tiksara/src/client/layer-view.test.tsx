import { afterEach, beforeAll, expect, it } from "vitest";

import Layer from "./layer";
import { REVIEW_NAME } from "./panel/view-switch";
import { cleanup, fireEvent, render, waitFor, within } from "./testing/dom";
import { config, openButton, overlay, Page, Text } from "./testing/layer-page";
import { SESSION_NAME } from "./voice/voice-toggle";

beforeAll(() => {
  Element.prototype.scrollIntoView = () => {};
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
});

function voicePage() {
  return (
    <>
      <Text class="text-lg">Pricing</Text>
      <Layer config={config} voice />
    </>
  );
}

it("stays on the session after a reload", async () => {
  const { unmount } = render(voicePage);
  const panel = await waitFor(overlay);
  await fireEvent.click(openButton(panel));
  await fireEvent.click(
    await within(panel).findByRole("button", { name: SESSION_NAME })
  );
  unmount();

  render(voicePage);

  const reloaded = await waitFor(overlay);
  const review = await within(reloaded).findByRole("button", {
    name: REVIEW_NAME,
  });
  expect(review.getAttribute("aria-pressed")).toBe("false");
});

it("opens on the overrides when voice was turned off since the session was left open", async () => {
  sessionStorage.setItem("tiksara-view", JSON.stringify("session"));
  render(() => <Page headline="text-lg" />);

  const panel = await waitFor(overlay);
  await fireEvent.click(openButton(panel));

  await expect(
    within(panel).findByRole("button", { name: /Pricing/ })
  ).resolves.toBeTruthy();
});
