import { afterEach, beforeAll, expect, it } from "vitest";

import Layer from "../layer";
import { addPageSheet } from "../testing/corner-page";
import { fireEvent, render, waitFor, within } from "../testing/dom";
import {
  byWholeText,
  codeStep,
  openButton,
  overlay,
  serveDevRoute,
  writtenAt,
} from "../testing/layer-page";
import { TOKEN_CSS } from "../testing/sfc";

beforeAll(() => {
  Element.prototype.scrollIntoView = () => {};
});

afterEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

it("takes a plain element from its row to its template, its token and its config entry", async () => {
  addPageSheet(TOKEN_CSS);
  serveDevRoute();
  render(() => (
    <>
      <p class="text-title leading-[1.2]" {...writtenAt(12)}>
        Pricing
      </p>
      <Layer config={{ elements: true }} />
    </>
  ));
  const panel = await waitFor(overlay);
  await fireEvent.click(openButton(panel));
  const row = await within(panel).findByRole("button", { name: /Pricing/ });
  expect(within(row).getByText("text-title")).toBeTruthy();

  await fireEvent.click(row);

  await expect(
    within(panel).findByRole("heading", { name: "<p>" })
  ).resolves.toBeTruthy();
  const template = await waitFor(() => codeStep(panel, /template/i));
  expect(within(template).getByText("Use the token as it is")).toBeTruthy();
  expect(
    within(codeStep(panel, /token/i)).getByText("Add a token for this style")
  ).toBeTruthy();
  const config = codeStep(panel, /config/i);
  expect(within(config).getByText("Allow on every <p>")).toBeTruthy();
  await expect(
    within(config).findByText(byWholeText(/component: "p"/))
  ).resolves.toBeTruthy();
  expect(
    within(panel).queryByRole("heading", { name: "Component" })
  ).toBeNull();
});
