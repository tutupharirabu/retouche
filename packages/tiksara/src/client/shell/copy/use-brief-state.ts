import { shallowRef, type Ref } from "vue";

import { afterRender } from "../../view/after-render";

/** A state that clears itself. Each new object restarts the wait, so set a fresh one per event. */
export function useBriefState<Value extends object>(
  ms: number
): Ref<Value | null> {
  const value: Ref<Value | null> = shallowRef<Value | null>(null);
  afterRender(
    () => [ms, value.value],
    ([waitMs, current]) => {
      if (current === null) {
        return;
      }
      const timer = window.setTimeout(() => {
        value.value = null;
      }, waitMs);
      return () => {
        window.clearTimeout(timer);
      };
    }
  );
  return value;
}
