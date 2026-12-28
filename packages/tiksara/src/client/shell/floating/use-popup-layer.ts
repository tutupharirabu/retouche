import { computed, type ComputedRef, inject } from "vue";

import { PopupContainer } from "../portal/overlay-root";

/** Where popups are drawn: the overlay's own layer, or null until it is there. Outside the overlay, the page. */
export function usePopupLayer(): ComputedRef<HTMLElement | null> {
  const container = inject(PopupContainer, null);
  return computed(() => (container ? container.value : document.body));
}
