import { afterEach, describe, expect, it } from "vitest";
import {
  type App,
  type CSSProperties,
  compile,
  type ComponentOptions,
  createApp,
  defineAsyncComponent,
  h,
  nextTick,
  ref,
} from "vue";

import { compileConfig } from "../../rules/find-overrides";
import { markVueSite } from "../../server/adapters/vue-templates";
import { locateSites } from "../inspector/use-instance-sites";
import {
  type OverrideInstance,
  scanOverrides,
} from "../overrides/scan-overrides";
import {
  measureBeforeClasses,
  measureOverride,
  stripOverride,
} from "../overrides/strip/strip-override";
import { WIDGET_MARKER } from "../shell/widget-events";
import { render } from "../testing/dom";
import { view } from "../view/view";

const COMPONENTS = ["Heading", "Text"];
const PROPS = { textSize: "font-size" } as const;
const config = compileConfig({ components: COMPONENTS, props: PROPS });
const OPTIONS = { components: COMPONENTS, config };

function sfc(
  name: string,
  template: string,
  rest: ComponentOptions = {}
): ComponentOptions {
  return {
    name,
    render: compile(template, {
      filename: `/app/${name}.vue`,
      nodeTransforms: [markVueSite],
    }),
    ...rest,
  };
}

const Heading = sfc("Heading", `<h1 class="text-5xl"><slot /></h1>`);
// As tailwind-merge does: the component's own class is gone from the DOM while the override is there.
const Text = sfc(
  "Text",
  `<p :class="$attrs.class ? $attrs.class : 'text-base'" :data-level="level" :style="$attrs.style"><slot /></p>`,
  { inheritAttrs: false, props: ["level", "textSize"] }
);
const Card = sfc(
  "Card",
  `<section><Text class="text-xs">Card</Text><slot /></section>`,
  { components: { Text } }
);
const MergedText = sfc(
  "Text",
  `<p class="text-gray-900 text-sm" style="font-size: 14px; font-weight: 400"><slot /></p>`
);

const LABEL_SIZES = { lg: "20px", sm: "12px" } as const;

const Label = view<{ fz?: keyof typeof LABEL_SIZES; sx?: CSSProperties }>(
  "Label",
  { fz: null, sx: null },
  (props, { slots }) =>
    () =>
      h(
        "span",
        {
          style: {
            fontSize: props.fz === undefined ? "14px" : LABEL_SIZES[props.fz],
            fontWeight: 400,
            ...props.sx,
          },
        },
        slots.default?.()
      )
);

const LABEL_OPTIONS = {
  components: ["Label"],
  config: compileConfig({
    components: ["Label"],
    props: { fz: "font-size", sx: "style" },
  }),
};

let app: App | null = null;

function mount(template: string, rest: ComponentOptions = {}): void {
  const container = document.createElement("div");
  document.body.append(container);
  app = createApp(
    sfc("Page", template, { components: { Card, Heading, Text }, ...rest })
  );
  app.mount(container);
}

function labels(): string[][] {
  return scanOverrides(OPTIONS).map(({ component, overrides }) => [
    component,
    ...overrides.map(({ label }) => label),
  ]);
}

function onlyInstance(): OverrideInstance {
  const [instance, ...others] = scanOverrides(OPTIONS);
  if (!instance || others.length > 0) {
    throw new Error("Expected exactly one override.");
  }
  return instance;
}

afterEach(() => {
  app?.unmount();
  app = null;
  document.body.replaceChildren();
});

describe("Vue overrides", () => {
  it("reports classes, styles and configured props, and stays silent on layout", () => {
    mount(`
      <Heading>Plain</Heading>
      <Heading class="mt-4">Spaced</Heading>
      <Heading class="mt-4 text-6xl">Large</Heading>
      <Heading style="letter-spacing: 2px">Tracked</Heading>
      <Text level="2" text-size="lg">Sized</Text>
    `);
    expect(labels()).toStrictEqual([
      ["Heading", "text-6xl"],
      ["Heading", "letter-spacing: 2px"],
      ["Text", 'textSize="lg"'],
    ]);
  });

  it("leaves components the config does not list alone", () => {
    const Caption = sfc("Caption", `<p class="text-lg font-bold"><slot /></p>`);
    mount(`<Caption>Caption</Caption>`, { components: { Caption } });
    expect(labels()).toStrictEqual([]);
  });
});

describe("Vue overrides with allow lists and variants", () => {
  it("lets an allow list exempt classes and properties", () => {
    const allowed = {
      components: ["Heading", "Text"],
      config: compileConfig({
        components: ["Heading", "Text"],
        allow: [
          { component: "Heading", classes: ["text-*"] },
          { component: "Heading", properties: ["font-weight"] },
        ],
      }),
    };
    mount(`
      <Heading class="text-lg font-bold">Allowed</Heading>
      <Heading class="text-lg" style="letter-spacing: 2px">Partial</Heading>
      <Text class="text-lg">Unlisted</Text>
    `);
    expect(
      scanOverrides(allowed).map(({ component, overrides }) => [
        component,
        ...overrides.map(({ label }) => label),
      ])
    ).toStrictEqual([
      ["Heading", "letter-spacing: 2px"],
      ["Text", "text-lg"],
    ]);
  });

  it("reads arbitrary variants around the class", () => {
    mount(
      `<Heading class="[&>svg]:text-lg [&>textarea]:text-lg">Arbitrary</Heading>`
    );
    expect(labels()).toStrictEqual([["Heading", "[&>textarea]:text-lg"]]);
  });
});

describe("Vue component ownership", () => {
  it("scans nothing inside the overlay's own host", () => {
    const page = render(() =>
      h(Text, { class: "text-lg" }, { default: () => "Panel" })
    );
    page.container.setAttribute(WIDGET_MARKER, "");
    expect(labels()).toStrictEqual([]);
  });

  it("credits slot content to the page and leaves out what a watched component writes", () => {
    const Quote = sfc("Text", `<Heading class="text-sm"><slot /></Heading>`, {
      components: { Heading },
    });
    mount(
      `<Quote>Own</Quote><Card><Heading class="font-bold">Slot</Heading></Card>`,
      { components: { Card, Heading, Quote } }
    );
    expect(labels()).toStrictEqual([
      ["Text", "text-xs"],
      ["Heading", "font-bold"],
    ]);
  });

  it("names a component without a script by its file", () => {
    const { name: _, ...unnamed } = sfc("Text", "<p><slot /></p>");
    mount(`<Plain class="text-xs">Small</Plain>`, {
      components: { Plain: { ...unnamed, __file: "/app/ui/Text.vue" } },
    });
    expect(labels()).toStrictEqual([["Text", "text-xs"]]);
  });
});

describe("Vue instance identity", () => {
  it("groups a list under one site and gives each instance a stable id", () => {
    mount(`<Text v-for="n in 3" :key="n" class="text-xs">{{ n }}</Text>`);
    const first = scanOverrides(OPTIONS);
    const second = scanOverrides(OPTIONS);
    expect(new Set(first.map(({ site }) => site)).size).toBe(1);
    expect(new Set(first.map(({ id }) => id)).size).toBe(3);
    expect(second.map(({ id }) => id)).toStrictEqual(first.map(({ id }) => id));
  });

  it("keeps an instance's id when the page re-renders it", async () => {
    const note = ref("first");
    mount(`<Text class="text-xs">{{ note }}</Text>`, {
      setup: () => ({ note }),
    });
    const first = onlyInstance();
    note.value = "second";
    await nextTick();
    const second = onlyInstance();
    expect(second.id).toBe(first.id);
    expect(second.node?.textContent).toBe("second");
  });
});

describe("Vue sites", () => {
  it("locates the call site and the component's own tag", async () => {
    mount(`<main>\n  <Heading class="text-6xl">Large</Heading>\n</main>`);
    const instance = onlyInstance();
    const sites = await locateSites(instance, COMPONENTS);
    expect(sites).toMatchObject({
      callSite: {
        request: { column: 2, fileName: "/app/Page.vue", line: 2 },
      },
      component: { request: { fileName: "/app/Heading.vue", line: 1 } },
      componentName: "Heading",
    });
    expect(instance.node?.outerHTML).toBe(
      '<h1 class="text-5xl text-6xl">Large</h1>'
    );
    const heading = document.querySelector("h1");
    expect(heading && (await locateSites(heading, COMPONENTS))).toStrictEqual(
      sites
    );
  });

  it("credits an async component to the tag that wrote it", async () => {
    const Lazy = defineAsyncComponent(
      async () => await Promise.resolve(Heading)
    );
    mount(`<Lazy class="text-6xl">Late</Lazy>`, { components: { Lazy } });
    await expect.poll(labels).toStrictEqual([["Heading", "text-6xl"]]);
    const sites = await locateSites(onlyInstance(), COMPONENTS);
    expect(sites.callSite).toMatchObject({
      request: { fileName: "/app/Page.vue" },
    });
  });
});

describe("Vue measuring", () => {
  it("shows the class the component dropped, then puts the override back", () => {
    // `level` is dynamic, so Vue's compiler tells updates to look at it alone.
    mount(`<Text class="mt-2 text-xl" :level="2">Merged</Text>`);
    const instance = onlyInstance();
    const node = document.querySelector("p");
    const restore = stripOverride(instance);
    expect(node?.className).toBe("mt-2");
    restore();
    expect(node?.className).toBe("mt-2 text-xl");
    expect(node?.dataset.level).toBe("2");
    expect(document.querySelector("p")).toBe(node);
  });

  it("reads the component's own classes", () => {
    mount(`<Text class="text-xl">Merged</Text>`);
    const instance = onlyInstance();
    expect(measureBeforeClasses([instance]).get(instance)).toStrictEqual([
      "text-base",
    ]);
    expect(document.querySelector("p")?.className).toBe("text-xl");
  });
});

describe("Vue measuring an override", () => {
  it("reads the element with and without the override", () => {
    mount(
      `<MergedText class="mt-4 text-lg" style="font-weight: 700">Pricing</MergedText>`,
      { components: { MergedText } }
    );
    expect(measureOverride(onlyInstance())).toStrictEqual({
      afterClasses: ["text-gray-900", "text-sm", "mt-4", "text-lg"],
      beforeClasses: ["text-gray-900", "text-sm", "mt-4"],
      readings: [
        {
          after: "14px",
          before: "14px",
          group: "font-size",
          property: "font-size",
        },
        {
          after: "700",
          before: "400",
          group: "font-weight",
          property: "font-weight",
        },
      ],
    });
  });
});

describe("Vue previewing an override", () => {
  it("previews the component without the override until released", () => {
    mount(`<MergedText class="text-lg font-bold">Pricing</MergedText>`, {
      components: { MergedText },
    });
    const node = document.querySelector("p");
    const rendered = node?.className;
    const release = stripOverride(onlyInstance());
    const duringPreview = node?.className;
    release();
    expect(duringPreview).toBe("text-gray-900 text-sm");
    expect(node?.className).toBe(rendered);
  });

  it("strips and restores a class, a style and a configured prop", () => {
    mount(
      `<Text class="text-xl" style="letter-spacing: 2px" text-size="lg">Styled</Text>`
    );
    const instance = onlyInstance();
    const node = document.querySelector("p");
    const restore = stripOverride(instance);
    expect(labels()).toStrictEqual([]);
    expect(node?.outerHTML).toBe('<p class="text-base" style="">Styled</p>');
    restore();
    expect(labels()).toStrictEqual([
      ["Text", "text-xl", "letter-spacing: 2px", 'textSize="lg"'],
    ]);
    expect(node?.className).toBe("text-xl");
    expect(node?.style.letterSpacing).toBe("2px");
  });
});

describe("Vue prop-driven measurements", () => {
  it("measures an override set through a component's props", () => {
    mount(
      `<Label fz="lg" :sx="{ fontWeight: 700, marginTop: '4px' }">Pricing</Label>`,
      { components: { Label } }
    );
    const [instance, ...others] = scanOverrides(LABEL_OPTIONS);
    if (!instance || others.length > 0) {
      throw new Error("Expected one overridden Label");
    }
    const node = document.querySelector("span");
    const rendered = node?.style.cssText;
    expect(measureOverride(instance).readings).toStrictEqual([
      {
        after: "20px",
        before: "14px",
        group: "font-size",
        property: "font-size",
      },
      {
        after: "700",
        before: "400",
        group: "font-weight",
        property: "font-weight",
      },
    ]);
    expect(node?.style.cssText).toBe(rendered);

    const restore = stripOverride(instance);
    expect(node?.style.cssText).toBe(
      "font-size: 14px; font-weight: 400; margin-top: 4px;"
    );
    restore();
    expect(node?.style.cssText).toBe(rendered);
  });
});

describe("Vue measuring while the page changes", () => {
  it("keeps what the parent rendered while the override was off", async () => {
    const size = ref("text-xl");
    const count = ref(0);
    mount(`<Text :class="size">{{ count }}</Text>`, {
      setup: () => ({ count, size }),
    });
    const node = document.querySelector("p");

    const restoreOld = stripOverride(onlyInstance());
    size.value = "text-2xl";
    await nextTick();
    restoreOld();
    expect(node?.className).toBe("text-2xl");

    const restoreSame = stripOverride(onlyInstance());
    count.value = 1;
    await nextTick();
    restoreSame();
    expect(node?.outerHTML).toBe('<p class="text-2xl">1</p>');
    size.value = "text-3xl";
    await nextTick();
    expect(node?.className).toBe("text-3xl");
  });

  it("does nothing once the component is gone", async () => {
    const isShown = ref(true);
    mount(`<Text v-if="isShown" class="text-xl">Bye</Text>`, {
      setup: () => ({ isShown }),
    });
    const instance = onlyInstance();
    const restore = stripOverride(instance);
    isShown.value = false;
    await nextTick();
    restore();
    stripOverride(instance)();
    expect(document.querySelector("p")).toBeNull();
    expect(labels()).toStrictEqual([]);
  });
});
