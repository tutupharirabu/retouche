import { describe, expect, it } from "vitest";
import type { z } from "zod";

import { type TiksaraConfig, tiksaraConfigSchema } from "../define-config";

function issuesOf(result: z.ZodSafeParseResult<TiksaraConfig>) {
  return result.success
    ? []
    : result.error.issues.map(({ message, path }) => [path.join("."), message]);
}

describe("checking a config written by hand or by an agent", () => {
  it("accepts the shape the template ships", () => {
    expect(
      issuesOf(
        tiksaraConfigSchema.safeParse({
          allow: [
            { classes: ["text-muted-*"] },
            { component: "Heading", properties: ["font-size"] },
          ],
          components: ["Button"],
        })
      )
    ).toStrictEqual([]);
  });

  it("points at a misspelled property", () => {
    expect(
      issuesOf(
        tiksaraConfigSchema.safeParse({
          allow: [{ properties: ["font-sizes"] }],
          components: ["Button"],
        })
      )
    ).toMatchObject([["allow.0.properties.0", expect.any(String)]]);
  });

  it("refuses an allow entry that lets nothing through", () => {
    expect(
      issuesOf(
        tiksaraConfigSchema.safeParse({
          allow: [{ component: "Text" }],
          components: ["Button"],
        })
      )
    ).toMatchObject([["allow.0", expect.any(String)]]);
  });

  it("accepts an allow entry that keeps a component's corners", () => {
    expect(
      issuesOf(
        tiksaraConfigSchema.safeParse({
          allow: [{ component: "Avatar", corners: true }],
          components: ["Button"],
        })
      )
    ).toStrictEqual([]);
  });
});

describe("what the config watches", () => {
  it("takes plain elements in place of components", () => {
    expect(
      issuesOf(tiksaraConfigSchema.safeParse({ elements: true }))
    ).toStrictEqual([]);
  });

  it.each([{}, { components: [] }, { elements: false }])(
    "refuses %j, which watches nothing",
    (config) => {
      expect(issuesOf(tiksaraConfigSchema.safeParse(config))).toStrictEqual([
        ["components", expect.stringContaining("elements")],
      ]);
    }
  );

  it("points at a misspelled field and at the components it leaves out", () => {
    expect(
      issuesOf(tiksaraConfigSchema.safeParse({ element: true }))
    ).toMatchObject([
      ["", expect.stringContaining("element")],
      ["components", expect.any(String)],
    ]);
  });
});

describe("a field the config does not know", () => {
  it("points at a misspelled field instead of dropping it", () => {
    expect(
      issuesOf(
        tiksaraConfigSchema.safeParse({
          allow: [{ classes: ["text-lg"], componet: "Text" }],
          components: ["Button"],
          prop: { fz: "font-size" },
        })
      )
    ).toMatchObject([
      ["allow.0", expect.stringContaining("componet")],
      ["", expect.stringContaining("prop")],
    ]);
  });
});

describe("props a library sets type through", () => {
  it("accepts a prop read as one property, several, a style object or a conditional one", () => {
    expect(
      issuesOf(
        tiksaraConfigSchema.safeParse({
          components: ["Text"],
          props: {
            "_*": "condition",
            fz: "font-size",
            sx: "style",
            textStyle: ["font-size", "line-height"],
          },
        })
      )
    ).toStrictEqual([]);
  });

  it("points at a prop mapped to a misspelled property", () => {
    expect(
      issuesOf(
        tiksaraConfigSchema.safeParse({
          components: ["Text"],
          props: { fz: "font-sizes" },
        })
      )
    ).toMatchObject([["props.fz", expect.any(String)]]);
  });

  it("refuses className and style, which are always read", () => {
    expect(
      issuesOf(
        tiksaraConfigSchema.safeParse({
          components: ["Text"],
          props: { className: "font-size", style: "style" },
        })
      )
    ).toMatchObject([
      ["props.className", expect.any(String)],
      ["props.style", expect.any(String)],
    ]);
  });
});
