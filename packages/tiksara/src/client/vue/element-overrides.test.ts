import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  type App,
  type ComponentOptions,
  createApp,
  defineComponent,
  h,
  nextTick,
  ref,
} from "vue";

import type { TiksaraConfig } from "../../rules/define-config";
import { compileConfig } from "../../rules/find-overrides";
import {
  type OverrideInstance,
  scanOverrides,
} from "../overrides/scan-overrides";
import { addPageSheet } from "../testing/corner-page";
import { sfc, TOKEN_CSS } from "../testing/sfc";

const ELEMENTS: TiksaraConfig = { elements: true };

let app: App | null = null;

function mount(template: string, rest: ComponentOptions = {}): void {
  const container = document.createElement("div");
  document.body.append(container);
  app = createApp(sfc("Page", template, rest));
  app.mount(container);
}

function scan(config: TiksaraConfig = ELEMENTS): OverrideInstance[] {
  return scanOverrides({
    components: config.components ?? [],
    config: compileConfig(config),
  });
}

/** The tag and overrides of each finding. */
function found(config?: TiksaraConfig): string[][] {
  return scan(config).map(({ component, overrides }) => [
    component,
    ...overrides.map(({ label }) => label),
  ]);
}

function changes(): [string, string, string, boolean][] {
  return scan().flatMap((instance) =>
    instance.kind === "element"
      ? instance.changes.map(
          ({
            added,
            appliesAtRest,
            group,
            removed,
          }): [string, string, string, boolean] => [
            group,
            removed.join(" "),
            added.join(" "),
            appliesAtRest,
          ]
        )
      : []
  );
}

beforeEach(() => {
  addPageSheet(TOKEN_CSS);
});

afterEach(() => {
  app?.unmount();
  app = null;
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

describe("plain elements that override their text token", () => {
  it("reports what replaces a value the token carries, and nothing else", () => {
    mount(`
      <p class="text-title leading-[1.2]">Height</p>
      <h2 class="text-title font-medium">Same weight</h2>
      <p class="text-title text-ink-white">Color</p>
      <p class="text-plain leading-[1.2]">Size-only token</p>
      <p class="leading-[1.2]">No token</p>
      <div class="text-title *:leading-9"><span>Child</span></div>
    `);
    expect(found()).toStrictEqual([
      ["p", "leading-[1.2]"],
      ["h2", "font-medium"],
    ]);
  });

  it("reads an inline style", () => {
    mount(`
      <p class="text-title" style="line-height: 1.2; color: red">Height</p>
      <p class="text-ui" style="font-weight: 700">Weight the token leaves open</p>
    `);
    expect(found()).toStrictEqual([["p", "line-height: 1.2"]]);
  });

  it("stays silent until the config turns it on", () => {
    mount(`<p class="text-title leading-[1.2]">Height</p>`);
    expect(found({ components: ["Text"] })).toStrictEqual([]);
  });
});

describe("tokens and overrides under variants", () => {
  const MIXED = `<p class="text-ui leading-[1.3] md:text-title md:tracking-normal">Mixed</p>`;

  it.each([
    { isWide: true, width: 1024 },
    { isWide: false, width: 390 },
  ])(
    "names the token each width replaces at $width px",
    ({ isWide, width }) => {
      vi.stubGlobal("innerWidth", width);
      mount(MIXED);
      expect(changes()).toStrictEqual([
        ["line-height", "text-ui", "leading-[1.3]", !isWide],
        ["line-height", "md:text-title", "leading-[1.3]", isWide],
        ["letter-spacing", "md:text-title", "md:tracking-normal", isWide],
      ]);
    }
  );

  it("pairs an override with the token in place where it starts to apply", () => {
    mount(`<p class="text-small md:text-caption lg:leading-[1.2]">Three</p>`);
    expect(changes()).toStrictEqual([
      ["line-height", "md:text-caption", "lg:leading-[1.2]", false],
    ]);
  });

  it("reports an override that waits for a state, apart from the one at rest", () => {
    mount(
      `<a class="text-title leading-[1.2] hover:leading-[1.3]">Hovered</a>`
    );
    expect(changes()).toStrictEqual([
      ["line-height", "text-title", "leading-[1.2]", true],
      ["line-height", "text-title", "hover:leading-[1.3]", false],
    ]);
  });
});

describe("plain elements with dynamic classes", () => {
  it("follows a ternary and an array as the state changes", async () => {
    const isTight = ref(false);
    mount(
      `<p :class="isTight ? 'text-title leading-[1.2]' : 'text-title'">Ternary</p>
      <h2 :class="['text-title', { 'leading-[1.3]': isTight }]">Array</h2>`,
      { setup: () => ({ isTight }) }
    );
    expect(found()).toStrictEqual([]);
    isTight.value = true;
    await nextTick();
    expect(found()).toStrictEqual([
      ["p", "leading-[1.2]"],
      ["h2", "leading-[1.3]"],
    ]);
  });

  it("gives a list one site, and each of its elements an id", () => {
    mount(
      `<li v-for="n in 3" :key="n" class="text-title leading-[1.2]">x</li>`
    );
    const instances = scan();
    expect(instances.map(({ site }) => site)).toStrictEqual(
      Array.from({ length: 3 }, () => "/app/Page.vue:1:1")
    );
    expect(new Set(instances.map(({ id }) => id)).size).toBe(3);
    expect(scan().map(({ id }) => id)).toStrictEqual(
      instances.map(({ id }) => id)
    );
  });
});

describe("who an element's override belongs to", () => {
  const Text = sfc("Text", `<p class="text-title leading-[1.3]"><slot /></p>`);
  const both = { components: ["Text"], elements: true };

  it("trusts a watched component's own template, and reads what the page puts in its slot", () => {
    mount(`<Text><b class="text-ui leading-[1.2]">Slot</b></Text>`, {
      components: { Text },
    });
    expect(found(both)).toStrictEqual([["b", "leading-[1.2]"]]);
  });

  it("reports a watched component's call site once, as the component", () => {
    mount(`<Text class="text-title leading-[1.2]">Once</Text>`, {
      components: { Text },
    });
    expect(
      scan(both).map(({ component, kind }) => [component, kind])
    ).toStrictEqual([["Text", "component"]]);
  });

  it("points at the tag that passed the class to a component nobody watches", () => {
    const Card = sfc("Card", `<section class="text-ui"><slot /></section>`);
    const LibraryLink = defineComponent({
      name: "LibraryLink",
      setup:
        (_props, { slots }) =>
        () =>
          h("a", slots.default?.()),
    });
    mount(
      `<main>
<LibraryLink class="text-ui leading-[1.3]">Link</LibraryLink>
<Card class="leading-[1.2]">Card</Card>
</main>`,
      { components: { Card, LibraryLink } }
    );
    expect(
      scan().map(({ component, site }) => [component, site])
    ).toStrictEqual([
      ["a", "/app/Page.vue:2:1"],
      ["section", "/app/Page.vue:3:1"],
    ]);
  });
});

describe("allowed overrides on plain elements", () => {
  it.each([
    { component: "p", classes: ["leading-*"] },
    { classes: ["leading-[1.2]"] },
    { component: "p", properties: ["line-height" as const] },
  ])("lets %j through", (entry) => {
    mount(
      `<p class="text-title leading-[1.2] font-medium">Allowed in part</p>`
    );
    expect(found({ allow: [entry], elements: true })).toStrictEqual([
      ["p", "font-medium"],
    ]);
  });

  it("keeps an entry for one tag off the others", () => {
    mount(`<h2 class="text-title leading-[1.2]">Heading</h2>`);
    const allow = [{ component: "p", classes: ["leading-*"] }];
    expect(found({ allow, elements: true })).toStrictEqual([
      ["h2", "leading-[1.2]"],
    ]);
  });
});
