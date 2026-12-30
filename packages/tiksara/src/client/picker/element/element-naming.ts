import type { ComputedRef } from "vue";

import { useStore } from "../../view/use-store";

/** Which component an element comes from. Names can come late, so they can be followed. */
export interface ElementNaming {
  nameOf: (element: Element) => string | null;
  subscribe: (listener: () => void) => () => void;
}

export function useElementName(
  naming: ElementNaming,
  element: () => Element | null
): ComputedRef<string | null> {
  return useStore(naming.subscribe, () => {
    const current = element();
    return current ? naming.nameOf(current) : null;
  });
}
