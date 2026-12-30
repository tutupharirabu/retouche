import { onTestFinished } from "vitest";
import type { CSSProperties } from "vue";

import { compileConfig } from "../../rules/find-overrides";
import { view } from "../view/view";
import type { RenderResult } from "./dom";

interface Place {
  height: number;
  left: number;
  top: number;
  width: number;
}

export const cornerConfig = compileConfig({ components: ["Text"] });

export const CARD_PLACE: Place = { height: 200, left: 0, top: 0, width: 300 };

export function placeAt(
  element: Element | null,
  { height, left, top, width }: Place
): void {
  if (!element) {
    throw new TypeError("Nothing to place");
  }
  Object.defineProperty(element, "getBoundingClientRect", {
    value: () => new DOMRect(left, top, width, height),
  });
}

export function placeChip(
  page: RenderResult,
  outer: Place,
  inner: Place
): void {
  placeAt(page.queryByTestId("card"), outer);
  placeAt(page.queryByTestId("button"), inner);
}

function rounded(radius: number): CSSProperties {
  return {
    borderBottomLeftRadius: `${radius}px`,
    borderBottomRightRadius: `${radius}px`,
    borderTopLeftRadius: `${radius}px`,
    borderTopRightRadius: `${radius}px`,
  };
}

export const Card = view("Card", {}, (_props, { slots }) => () => (
  <section
    data-testid="card"
    style={{ backgroundColor: "white", ...rounded(14) }}
  >
    {slots.default?.()}
  </section>
));

export const Button = view<{ radius: number }>(
  "Button",
  { radius: null },
  (props) => () => (
    <button
      data-testid="button"
      style={{
        backgroundColor: "rgb(240, 240, 240)",
        ...rounded(props.radius),
      }}
      type="button"
    >
      Save
    </button>
  )
);

export function addPageSheet(css: string): void {
  const sheet = document.createElement("style");
  sheet.textContent = css;
  document.head.append(sheet);
  onTestFinished(() => {
    sheet.remove();
  });
}
