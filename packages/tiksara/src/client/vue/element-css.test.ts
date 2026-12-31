import { afterEach, describe, expect, it } from "vitest";
import {
  type App,
  type Component,
  type ComponentOptions,
  createApp,
  h,
} from "vue";

import { compileConfig } from "../../rules/find-overrides";
import {
  type OverrideInstance,
  scanOverrides,
} from "../overrides/scan-overrides";
import { measureOverride } from "../overrides/strip/strip-override";
import { addPageSheet } from "../testing/corner-page";
import { sfc, TOKEN_CSS } from "../testing/sfc";

const OPTIONS = { components: [], config: compileConfig({ elements: true }) };

let app: App | null = null;

const draw = () => h("p", { class: "text-title leading-[1.2]" }, "Drawn");

function mountPage(page: Component): void {
  const container = document.createElement("div");
  document.body.append(container);
  app = createApp(page);
  app.mount(container);
}

function mount(template: string, rest: ComponentOptions = {}): void {
  mountPage(sfc("Page", template, rest));
}

function scan(): OverrideInstance[] {
  return scanOverrides(OPTIONS);
}

/** What replaces what, as `token > override`. */
function replaced(): string[] {
  return scan().flatMap((instance) =>
    instance.kind === "element"
      ? instance.changes.map(
          ({ added, removed }) => `${removed.join(" ")} > ${added.join(" ")}`
        )
      : []
  );
}

afterEach(() => {
  app?.unmount();
  app = null;
  document.body.replaceChildren();
});

describe("text tokens written in any CSS", () => {
  it("reads Tailwind 3 utilities", () => {
    addPageSheet(`
      .text-lg { font-size: 1.125rem; line-height: 1.75rem }
      .leading-6 { line-height: 1.5rem }
    `);
    mount(`<p class="text-lg leading-6">Tight</p><p class="text-lg">Plain</p>`);
    expect(replaced()).toStrictEqual(["text-lg > leading-6"]);
  });

  it("reads a class of a stylesheet or a CSS module, and the font shorthand", () => {
    addPageSheet(`
      ._title_x1 { font: 500 20px/1.3 sans-serif }
      ._loose_x1 { line-height: 1.8 }
      ._spaced_x1 { letter-spacing: 1px }
    `);
    mount(`<h2 class="_title_x1 _loose_x1 _spaced_x1">Module</h2>`);
    expect(replaced()).toStrictEqual(["_title_x1 > _loose_x1"]);
  });

  it("takes a class that sets a size of its own as another token, not as an override", () => {
    addPageSheet(`
      .title { font-size: 20px; line-height: 1.3 }
      .title--big { font-size: 28px; line-height: 1.2 }
      @media (width >= 810px) { .title { line-height: 1.2 } }
    `);
    mount(`<h2 class="title title--big">Big</h2><h2 class="title">Title</h2>`);
    expect(replaced()).toStrictEqual([]);
  });
});

describe("the cascade between a token and what is put on top", () => {
  it("leaves out a class that loses to the token", () => {
    addPageSheet(`
      @layer base, components, utilities;
      .early { line-height: 1 }
      .title { font-size: 20px; line-height: 1.3 }
      @layer utilities { .layered { line-height: 1 } }
      main .strong { font-size: 20px; line-height: 1.3 }
      .late { line-height: 1 }
    `);
    mount(`<main>
      <p class="title early">Written before</p>
      <p class="title layered">In a layer</p>
      <p class="strong late">Less specific</p>
      <p class="title late">Wins</p>
    </main>`);
    expect(replaced()).toStrictEqual(["title > late"]);
  });

  it("follows the order the layers are declared in, not the order they are filled in", () => {
    addPageSheet(`
      @layer components, utilities;
      @layer utilities { .leading-6 { line-height: 24px } }
      @layer components { .title { font-size: 20px; line-height: 1.3 } }
    `);
    mount(`<p class="title leading-6">Layered</p>`);
    expect(replaced()).toStrictEqual(["title > leading-6"]);
  });
});

describe("rules that ask for more than the class", () => {
  it("counts a rule only where the elements around it match", () => {
    addPageSheet(`
      .title { font-size: 20px; line-height: 1.3 }
      .card .tight { line-height: 1 }
      .loud:hover { letter-spacing: 1px; line-height: 2 }
    `);
    mount(`<main>
      <p class="title tight">Outside</p>
      <div class="card"><p class="title tight">Inside</p></div>
      <p class="title loud">Hovered</p>
    </main>`);
    const [inside, hovered, ...others] = scan();
    expect(others).toStrictEqual([]);
    expect(inside?.node?.textContent).toBe("Inside");
    expect(hovered).toMatchObject({
      changes: [
        {
          added: ["loud"],
          appliesAtRest: false,
          elsewhere: { widths: [0, Number.POSITIVE_INFINITY] },
        },
      ],
    });
  });
});

describe("a line height written on the token itself", () => {
  const MODIFIED = String.raw`
    .text-lg { font-size: 18px; line-height: 28px }
    .text-lg\/7 { font-size: 18px; line-height: 20px }
    .text-huge\/7 { font-size: 40px; line-height: 20px }
  `;

  it("compares it with the plain token, and puts it back", () => {
    addPageSheet(MODIFIED);
    mount(`<p class="mt-2 text-lg/7">Modified</p>`);
    const [instance] = scan();
    const node = document.querySelector("p");
    expect(replaced()).toStrictEqual(["text-lg > text-lg/7"]);
    expect(instance && measureOverride(instance)).toMatchObject({
      beforeClasses: ["mt-2", "text-lg"],
      readings: [{ after: "20px", before: "28px" }],
    });
    expect(node?.outerHTML).toBe('<p class="mt-2 text-lg/7">Modified</p>');
  });

  it("stays silent when the page has no plain token to compare with", () => {
    addPageSheet(MODIFIED);
    mount(`<p class="text-huge/7">Modified</p>`);
    expect(replaced()).toStrictEqual([]);
  });
});

describe("what an override does at another width", () => {
  it("measures it without leaving a trace, and names the widths", () => {
    addPageSheet(`
      .title { font-size: 20px; line-height: 30px }
      .tight { line-height: 24px }
      @media (width >= 810px) { .wide { font-size: 40px; line-height: 50px } }
    `);
    mount(`<p class="title tight wide" style="color: red">Two widths</p>`);
    const [instance] = scan();
    if (instance?.kind !== "element") {
      throw new Error("Expected a plain element.");
    }
    const [change] = instance.changes;
    const before = instance.node.outerHTML;
    const { elsewhere } = measureOverride(instance);
    expect(change?.elsewhere?.widths).toStrictEqual([0, 810]);
    expect(change && elsewhere.get(change)).toStrictEqual({
      after: "24px",
      before: "30px",
    });
    expect(instance.node.outerHTML).toBe(before);
  });

  it("measures a Tailwind 4 token, whose variable every utility sets to something else", () => {
    addPageSheet(`
      .title { font-size: 20px; line-height: var(--tw-leading, 30px) }
      .leading-6 { --tw-leading: 24px; line-height: 24px }
      .leading-7 { --tw-leading: 28px; line-height: 28px }
      @media (width >= 1200px) { .wide { --tw-leading: 50px; line-height: 50px } }
    `);
    mount(`<p class="title wide">Later</p>`);
    const [instance] = scan();
    expect(
      instance && [...measureOverride(instance).elsewhere.values()]
    ).toMatchObject([{ after: "50px" }]);
  });

  it("shows no value that depends on the width", () => {
    addPageSheet(`
      :root { --fluid: 20px }
      @media (width >= 810px) { :root { --fluid: 40px } }
      .title { font-size: var(--fluid); line-height: 30px }
      .tight { line-height: 24px }
      @media (width >= 810px) { .wide { font-size: 40px; line-height: 50px } }
    `);
    mount(`<p class="title tight wide">Fluid</p>`);
    const [instance] = scan();
    expect(instance && [...measureOverride(instance).elsewhere]).toStrictEqual(
      []
    );
  });
});

describe("tags without a mark", () => {
  it("reports what the app draws in JSX or a render function, and not what a library draws", () => {
    addPageSheet(TOKEN_CSS);
    mountPage({ __hmrId: "a1", name: "Drawn", render: draw });
    expect(scan()).toMatchObject([{ component: "p", source: null }]);
    app?.unmount();
    mountPage({ __file: "/app/Drawn.vue", render: draw });
    expect(scan()).toMatchObject([
      { source: { fileName: "/app/Drawn.vue", line: null } },
    ]);
    app?.unmount();
    mountPage({ name: "LibraryPart", render: draw });
    expect(scan()).toStrictEqual([]);
    app?.unmount();
    mountPage({ __file: "/app/node_modules/kit/Part.vue", render: draw });
    expect(scan()).toStrictEqual([]);
  });

  it("points at the tag that passed the class, past a comment beside the root", () => {
    addPageSheet(TOKEN_CSS);
    const Card = sfc(
      "Card",
      `<!-- Card --><section class="text-ui"><slot /></section>`
    );
    mount(`<Card class="leading-[1.2]">Card</Card>`, { components: { Card } });
    expect(scan().map(({ site }) => site)).toStrictEqual(["/app/Page.vue:1:1"]);
  });
});
