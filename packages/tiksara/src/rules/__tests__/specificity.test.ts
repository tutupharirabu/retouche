import { expect, it } from "vitest";

import { specificityOf } from "../elements/specificity";

it("orders selectors as the cascade does", () => {
  const weakestFirst = [
    ":where(.card) :where(.title)",
    ".title",
    "p.title",
    ".title::before, main p.title",
    String.raw`.md\:x .title`,
    "#app .title",
  ];
  const weights = weakestFirst.map((selector) =>
    specificityOf(selector, "title")
  );
  expect(weights).toStrictEqual(weights.toSorted((a, b) => a - b));
  expect(new Set(weights).size).toBe(weakestFirst.length);
});

it("weighs a list by its strongest member, and only by the parts that reach the class", () => {
  expect(specificityOf(":is(#app, p) .title", "title")).toBe(
    specificityOf("#app .title", "title")
  );
  expect(specificityOf("#app .other, .title", "title")).toBe(
    specificityOf(".title", "title")
  );
});
