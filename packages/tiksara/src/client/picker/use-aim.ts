import { computed, type ComputedRef, shallowRef } from "vue";

import { afterRender } from "../view/after-render";
import { type AimKey, stepAim } from "./aim/element-walk";

const REST_MS = 100;

interface AimState {
  element: Element | null;
  isShown: boolean;
}

export interface Aim {
  aimAt: (element: Element | null) => void;
  aimed: Element | null;
  step: (key: AimKey, backwards: boolean) => void;
}

const UNAIMED: AimState = { element: null, isShown: false };

function pointedAt(current: AimState, element: Element | null): AimState {
  if (element === null) {
    return current.isShown ? { ...current, isShown: false } : current;
  }
  return current.isShown && current.element === element
    ? current
    : { element, isShown: true };
}

/** `onRest` is called with each element the aim stays on for a moment. */
export function useAim(onRest: (element: Element) => void): ComputedRef<Aim> {
  const aim = shallowRef<AimState>(UNAIMED);
  let cameFromRef: WeakMap<Element, Element> | null = null;
  const aimed = computed(() => (aim.value.isShown ? aim.value.element : null));
  afterRender(
    () => [aimed.value],
    ([rested]) => {
      if (!rested) {
        return;
      }
      const timer = window.setTimeout(() => {
        onRest(rested);
      }, REST_MS);
      return () => {
        window.clearTimeout(timer);
      };
    }
  );

  const aimAt = (element: Element | null) => {
    aim.value = pointedAt(aim.value, element);
  };
  const step = (key: AimKey, backwards: boolean) => {
    const cameFrom = cameFromRef ?? new WeakMap<Element, Element>();
    cameFromRef = cameFrom;
    const next = stepAim({
      backwards,
      cameFrom,
      from: aim.value.element,
      key,
    });
    if (next) {
      next.scrollIntoView({ block: "nearest", inline: "nearest" });
      aim.value = { element: next, isShown: true };
    }
  };

  return computed(() => ({
    aimAt,
    aimed: aimed.value,
    step,
  }));
}
