import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type App, type ComponentOptions, createApp, nextTick, ref } from "vue";

import { compileConfig } from "../../../rules/find-overrides";
import { addPageSheet } from "../../testing/corner-page";
import { sfc, TOKEN_CSS } from "../../testing/sfc";
import { type OverrideInstance, scanOverrides } from "../scan-overrides";
import { stripOverride } from "./strip-override";

const OPTIONS = {
  components: [],
  config: compileConfig({ elements: true }),
};

let app: App | null = null;

function mount(template: string, rest: ComponentOptions = {}): Element {
  const container = document.createElement("div");
  document.body.append(container);
  app = createApp(sfc("Page", template, rest));
  app.mount(container);
  const element = container.firstElementChild;
  if (!element) {
    throw new Error("The page is empty");
  }
  return element;
}

function onlyInstance(): OverrideInstance {
  const [instance, ...others] = scanOverrides(OPTIONS);
  if (!instance || others.length > 0) {
    throw new Error("Expected exactly one override.");
  }
  return instance;
}

beforeEach(() => {
  addPageSheet(TOKEN_CSS);
});

afterEach(() => {
  app?.unmount();
  app = null;
  document.body.replaceChildren();
});

describe("holding a plain element's override off", () => {
  it("puts the class and the style back exactly as they were", () => {
    const node = mount(
      `<p class="mt-2 text-title leading-[1.2]" style="color: red; letter-spacing: 2px">Both</p>`
    );
    node.setAttribute("class", "  mt-2 text-title   leading-[1.2] ");
    node.setAttribute("style", "color:red;letter-spacing:2px !important");
    const before = node.outerHTML;
    const restore = stripOverride(onlyInstance());
    expect(node.className).toBe("mt-2 text-title");
    expect(node.getAttribute("style")).toBe("color: red;");
    restore();
    expect(node.outerHTML).toBe(before);
  });

  it.each([
    "text-ui leading-[1.3]",
    // What the element shows while the override is off.
    "text-title",
  ])("keeps %j, set by the app meanwhile", async (next) => {
    const className = ref("text-title leading-[1.2]");
    const node = mount(`<p :class="className">Changing</p>`, {
      setup: () => ({ className }),
    });
    const restore = stripOverride(onlyInstance());
    className.value = next;
    await nextTick();
    restore();
    expect(node.className).toBe(next);
  });

  it("keeps a style the app changed or dropped meanwhile", async () => {
    const style = ref<Record<string, string>>({
      letterSpacing: "2px",
      lineHeight: "1.2",
    });
    const node = mount(`<p class="text-title" :style="style">Changing</p>`, {
      setup: () => ({ style }),
    });
    const restore = stripOverride(onlyInstance());
    style.value = { lineHeight: "1.4" };
    await nextTick();
    restore();
    expect(node.getAttribute("style")).toBe("line-height: 1.4;");
  });
});

describe("holding an override off while something else changes the element", () => {
  it("keeps a class added straight to the element meanwhile", () => {
    const node = mount(`<p class="text-title leading-[1.2]">Animated</p>`);
    const restore = stripOverride(onlyInstance());
    node.classList.add("is-visible");
    restore();
    expect([...node.classList].toSorted()).toStrictEqual([
      "is-visible",
      "leading-[1.2]",
      "text-title",
    ]);
  });

  it("does nothing once the element is gone", async () => {
    const isShown = ref(true);
    const node = mount(
      `<p v-if="isShown" class="text-title leading-[1.2]">Bye</p>`,
      { setup: () => ({ isShown }) }
    );
    const instance = onlyInstance();
    const restore = stripOverride(instance);
    isShown.value = false;
    await nextTick();
    restore();
    stripOverride(instance)();
    expect(node.isConnected).toBeFalsy();
  });
});
