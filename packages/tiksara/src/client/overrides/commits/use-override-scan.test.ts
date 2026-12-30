import { describe, expect, it, vi } from "vitest";
import { type ComputedRef, h, nextTick, ref } from "vue";

import { compileConfig } from "../../../rules/find-overrides";
import { render, renderHook } from "../../testing/dom";
import { view } from "../../view/view";
import type { OverrideInstance } from "../scan-overrides";
import { stripOverride } from "../strip/strip-override";
import { useOverrideScan } from "./use-override-scan";

const OPTIONS = {
  components: ["Text"],
  config: compileConfig({ components: ["Text"] }),
};

const Text = view(
  "Text",
  {},
  (_props, { slots }) =>
    () =>
      h("p", { class: "text-base" }, slots.default?.())
);

function labels(result: ComputedRef<OverrideInstance[]>): string[][] {
  return result.value.map(({ component, overrides }) => [
    component,
    ...overrides.map(({ label }) => label),
  ]);
}

describe("scanning the page after commits", () => {
  it("notices a class changed on the page and settles after strip and restore", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      const size = ref("text-lg");
      const page = render(() =>
        h(Text, { class: size.value }, () => "Pricing")
      );
      const { result, unmount } = renderHook(() =>
        useOverrideScan(() => ({ isPaused: false, scan: OPTIONS }))
      );

      expect(labels(result)).toStrictEqual([["Text", "text-lg"]]);

      size.value = "text-2xl";
      await nextTick();
      await vi.advanceTimersByTimeAsync(0);
      await vi.advanceTimersByTimeAsync(100);
      expect(labels(result)).toStrictEqual([["Text", "text-2xl"]]);

      const instance = result.value[0];
      if (!instance) {
        throw new Error("Expected one override.");
      }
      const restore = stripOverride(instance);
      restore();
      await nextTick();
      await vi.advanceTimersByTimeAsync(0);
      await vi.advanceTimersByTimeAsync(500);
      expect(result.value[0]).toBe(instance);
      expect(labels(result)).toStrictEqual([["Text", "text-2xl"]]);
      unmount();
      page.unmount();
    } finally {
      vi.useRealTimers();
    }
  });
});
