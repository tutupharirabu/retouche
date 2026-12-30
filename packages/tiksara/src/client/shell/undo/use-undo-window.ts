import { type ComputedRef, computed, shallowRef } from "vue";

import { afterRender } from "../../view/after-render";

export const UNDO_MS = 6000;

interface Holders {
  onFocusin: (event: FocusEvent) => void;
  onFocusout: (event: FocusEvent) => void;
  onPointerenter: () => void;
  onPointerleave: () => void;
}

interface Hold {
  holders: Holders;
  isHeld: ComputedRef<boolean>;
}

// Time stops while the pointer or the keyboard is on the undo, so reaching for it never loses it.
function useHold(): Hold {
  const isPointed = shallowRef(false);
  const isFocused = shallowRef(false);
  const holders: Holders = {
    onFocusin: (event) => {
      isFocused.value =
        event.target instanceof Element &&
        event.target.matches(":focus-visible");
    },
    onFocusout: (event) => {
      const current = event.currentTarget;
      const next = event.relatedTarget;
      if (
        !(current instanceof Node) ||
        !(next instanceof Node) ||
        !current.contains(next)
      ) {
        isFocused.value = false;
      }
    },
    onPointerenter: () => {
      isPointed.value = true;
    },
    onPointerleave: () => {
      isPointed.value = false;
    },
  };
  const isHeld = computed(() => isPointed.value || isFocused.value);
  return { holders, isHeld };
}

// `offered` is what the undo would bring back, null when there is none: offering something else starts over.
export function useUndoWindow(
  offered: () => string | readonly object[] | null,
  onExpire: () => void
): ComputedRef<Holders> {
  const { holders, isHeld } = useHold();
  afterRender(
    (): [string | readonly object[] | null, boolean] => [
      offered(),
      isHeld.value,
    ],
    ([value, held]) => {
      if (value === null || held) {
        return;
      }
      const timer = window.setTimeout(onExpire, UNDO_MS);
      return () => {
        window.clearTimeout(timer);
      };
    }
  );
  return computed(() => holders);
}
