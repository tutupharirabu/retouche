import type { Ref } from "vue";

import { GripIcon } from "../shell/icons";
import { view } from "../view/view";
import type { ResizeProps } from "./gestures/use-panel-resize";
import type { Dock } from "./use-dock";

interface SurfaceProps {
  dock: Dock;
  elementRef: Ref<HTMLDivElement | null>;
  isOpen: boolean;
  resize: ResizeProps;
}

export const Surface = view<SurfaceProps>(
  "Surface",
  { dock: null, elementRef: null, isOpen: null, resize: null },
  (props, { slots }) =>
    () => {
      const { dock, elementRef, isOpen, resize } = props;
      return (
        <div class="dt-stage">
          <div
            aria-hidden="true"
            class="dt-frame"
            data-pinned={isOpen && dock.isPinned}
            data-side={dock.side}
          >
            <span class="dt-frame-under" />
            <span class="dt-frame-page" />
          </div>
          <div
            class="dt-surface glass"
            data-centered={dock.isCentered}
            data-edge={dock.edge}
            data-pinned={dock.isPinned}
            data-side={dock.side}
            data-state={isOpen ? "panel" : "bar"}
            part="surface"
            ref={elementRef}
          >
            {slots.default?.()}
          </div>
          {isOpen && (
            <button
              aria-label="Resize panel"
              class="dt-resize"
              title="Drag to resize, double-click to reset"
              type="button"
              {...resize}
            >
              <GripIcon />
            </button>
          )}
        </div>
      );
    }
);
