import { shallowRef, type VNodeChild } from "vue";

import { GripIcon, PanelIcon } from "../shell/icons";
import { afterRender } from "../view/after-render";
import { view } from "../view/view";
import type { GripProps } from "./gestures/use-snap-drag";

// The surface morphs between explicit sizes; CSS cannot transition from the bar's intrinsic width.
function useBarSize() {
  const toolbarRef = shallowRef<HTMLDivElement | null>(null);

  afterRender(
    () => [],
    () => {
      const toolbar = toolbarRef.value;
      const surface = toolbar?.parentElement;
      if (!(toolbar && surface) || typeof ResizeObserver === "undefined") {
        return;
      }
      const observer = new ResizeObserver(() => {
        const { height, width } = toolbar.getBoundingClientRect();
        surface.style.setProperty("--rt-bar-w", `${width}px`);
        surface.style.setProperty("--rt-bar-h", `${height}px`);
      });
      observer.observe(toolbar);
      return () => {
        observer.disconnect();
      };
    }
  );

  return toolbarRef;
}

/** What the button that opens the panel shows before its icon. */
export interface OpenFace {
  face: () => VNodeChild;
  /** Left out when `face` reads well alone. */
  name?: string;
}

interface ToolbarProps {
  grip: GripProps;
  isOpen: boolean;
  onOpen: () => void;
  open: OpenFace;
}

export const Toolbar = view<ToolbarProps>(
  "Toolbar",
  { grip: null, isOpen: null, onOpen: null, open: null },
  (props, { slots }) => {
    const toolbarRef = useBarSize();

    return () => {
      const { grip, isOpen, onOpen, open } = props;
      return (
        <div
          aria-label="Tiksara"
          class="dt-toolbar"
          inert={isOpen}
          ref={toolbarRef}
          role="toolbar"
        >
          <button
            aria-label="Move Tiksara"
            class="dt-grip"
            title="Drag to a corner or the middle of an edge"
            type="button"
            {...grip}
          >
            <GripIcon />
          </button>
          {slots.default?.()}
          <button
            aria-expanded={isOpen}
            aria-label={open.name}
            class="dt-open"
            onClick={onOpen}
            title={open.name}
            type="button"
          >
            {open.face()}
            <PanelIcon />
          </button>
        </div>
      );
    };
  }
);
