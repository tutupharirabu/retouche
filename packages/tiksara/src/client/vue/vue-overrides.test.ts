import { afterEach, describe, expect, it } from "vitest";
import {
  type App,
  compile,
  type ComponentOptions,
  createApp,
  defineAsyncComponent,
  nextTick,
  ref,
} from "vue";

import { compileConfig } from "../../rules/find-overrides";
import { markVueSite } from "../../server/adapters/vue-templates";
import { type OverrideInstance, scanOverrides } from "../fiber/scan-overrides";
import {
  measureBeforeClasses,
  stripOverride,
} from "../fiber/strip/strip-override";
import { locateSites } from "../inspector/use-instance-sites";

const COMPONENTS = ["Heading", "Text"];
const OPTIONS = {
  components: COMPONENTS,
  config: compileConfig({
    components: COMPONENTS,
    props: { textSize: "font-size" },
  }),
};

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
  `<p :class="$attrs.class ? $attrs.class : 'text-base'" :data-level="level"><slot /></p>`,
  { inheritAttrs: false, props: ["level", "textSize"] }
);
const Card = sfc(
  "Card",
  `<section><Text class="text-xs">Card</Text><slot /></section>`,
  { components: { Text } }
);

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
      <Text text-size="lg">Sized</Text>
    `);
    expect(labels()).toStrictEqual([
      ["Heading", "text-6xl"],
      ["Heading", "letter-spacing: 2px"],
      ["Text", 'textSize="lg"'],
    ]);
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

  it("groups a list under one site and gives each instance a stable id", () => {
    mount(`<Text v-for="n in 3" :key="n" class="text-xs">{{ n }}</Text>`);
    const first = scanOverrides(OPTIONS);
    const second = scanOverrides(OPTIONS);
    expect(new Set(first.map(({ site }) => site)).size).toBe(1);
    expect(new Set(first.map(({ id }) => id)).size).toBe(3);
    expect(second.map(({ id }) => id)).toStrictEqual(first.map(({ id }) => id));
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
