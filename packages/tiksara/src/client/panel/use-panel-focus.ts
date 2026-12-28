import type { Ref } from "vue";

import { claimLostFocus, focusedElementAround } from "../shell/focused-element";
import { afterRender } from "../view/after-render";

export interface PanelView {
  instanceId: number | null;
  isOpen: boolean;
  isRestored: boolean;
  placeId: string | null;
  propertyFilter: string | null;
}

type ShownView = Pick<PanelView, "instanceId" | "isOpen" | "placeId">;

function focusFirst(panel: HTMLElement, selectors: string[]): void {
  for (const selector of selectors) {
    const target = panel.querySelector<HTMLElement>(selector);
    if (target) {
      target.focus({ preventScroll: true });
      return;
    }
  }
}

function holdsFocus(panel: HTMLElement): boolean {
  const focused = focusedElementAround(panel);
  return focused
    ? panel.contains(focused)
    : document.activeElement === document.body;
}

function returnFocusToOpener(panel: HTMLElement): void {
  if (holdsFocus(panel)) {
    panel.parentElement
      ?.querySelector<HTMLElement>(".dt-open")
      ?.focus({ preventScroll: true });
  }
}

export function usePanelFocus(
  panelRef: Readonly<Ref<HTMLElement | null>>,
  view: () => PanelView
): void {
  const initial = view();
  let shown: ShownView = {
    instanceId: initial.instanceId,
    isOpen: initial.isOpen && initial.isRestored,
    placeId: initial.placeId,
  };

  afterRender(
    () => {
      const { instanceId, isOpen, placeId } = view();
      return [instanceId, isOpen, placeId];
    },
    ([instanceId, isOpen, placeId]) => {
      const panel = panelRef.value;
      const previous = shown;
      shown = { instanceId, isOpen, placeId };
      if (!panel) {
        return;
      }
      if (isOpen !== previous.isOpen) {
        if (isOpen) {
          focusFirst(panel, [".dt-body h2", "h2"]);
        } else {
          returnFocusToOpener(panel);
        }
        return;
      }
      if (!isOpen) {
        return;
      }
      if (placeId === previous.placeId) {
        if (instanceId !== previous.instanceId) {
          claimLostFocus(panel.querySelector<HTMLElement>(".dt-body h2"));
        }
        return;
      }
      if (placeId === null && !holdsFocus(panel)) {
        return;
      }
      const landing =
        placeId === null
          ? [`[data-instance-id="${previous.instanceId}"]`, ".dt-title"]
          : [".dt-body h2", ".dt-title"];
      focusFirst(panel, landing);
    }
  );
}
