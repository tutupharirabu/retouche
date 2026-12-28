import { type ShallowRef, type VNodeChild, shallowRef } from "vue";

import { presence } from "../motion/presence";
import type { SheetHandleProps } from "../surface/gestures/use-sheet-drag";
import type { GripProps } from "../surface/gestures/use-snap-drag";
import type { PanelMove } from "../use-layer-navigation";
import { afterRender } from "../view/after-render";
import { attached } from "../view/attached";
import { view } from "../view/view";
import { type PanelView, usePanelFocus } from "./use-panel-focus";

export interface PanelHandles {
  grip: GripProps;
  sheet: SheetHandleProps;
}

interface PanelProps {
  chrome: () => VNodeChild;
  foot: () => VNodeChild;
  handles: PanelHandles;
  head: () => VNodeChild;
  move: PanelMove | null;
  view: PanelView;
}

// The voice view runs its conversation under the head, and CSS cannot read the head's height to pad the body by it.
function useHeadHeight(
  panelRef: Readonly<ShallowRef<HTMLElement | null>>
): ShallowRef<HTMLDivElement | null> {
  const headRef = shallowRef<HTMLDivElement | null>(null);

  afterRender(
    () => [],
    () => {
      const head = headRef.value;
      const panel = panelRef.value;
      if (!(head && panel) || typeof ResizeObserver === "undefined") {
        return;
      }
      const observer = new ResizeObserver(() => {
        panel.style.setProperty("--head-height", `${head.offsetHeight}px`);
      });
      observer.observe(head);
      return () => {
        observer.disconnect();
      };
    }
  );

  return headRef;
}

export const Panel = view<PanelProps>(
  "Panel",
  {
    chrome: null,
    foot: null,
    handles: null,
    head: null,
    move: null,
    view: null,
  },
  (props, { slots }) => {
    const panelRef = shallowRef<HTMLElement | null>(null);
    usePanelFocus(panelRef, () => props.view);
    const headRef = useHeadHeight(panelRef);

    return () => {
      const { chrome, foot, handles, head, move, view: panelView } = props;
      return (
        <aside
          aria-label="Tiksara panel"
          class="dt-panel"
          data-nav={move ?? undefined}
          inert={!panelView.isOpen}
          ref={panelRef}
        >
          <button class="dt-sheet-handle" type="button" {...handles.sheet} />
          <div class="dt-head" ref={headRef}>
            <button
              aria-label="Move panel"
              class="dt-head-drag"
              title="Drag to the other side"
              type="button"
              {...handles.grip}
            />
            {head()}
          </div>
          {chrome()}
          <div
            class="dt-body"
            key={
              panelView.placeId ??
              `overview:${panelView.propertyFilter ?? "all"}`
            }
            {...attached(presence)}
          >
            {slots.default?.()}
          </div>
          {foot()}
        </aside>
      );
    };
  }
);
