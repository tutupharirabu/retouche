import type { VNodeChild } from "vue";

import type { PanelHandles } from "../panel/panel";
import { view } from "../view/view";
import { usePanelResize } from "./gestures/use-panel-resize";
import { useSheetDrag } from "./gestures/use-sheet-drag";
import { type GripProps, useSnapDrag } from "./gestures/use-snap-drag";
import { Surface } from "./surface";
import type { Dock } from "./use-dock";

interface DockedSurfaceProps {
  renderBar: (grip: GripProps) => VNodeChild;
  dock: Dock;
  isOpen: boolean;
  onClose: () => void;
  renderPanel: (handles: PanelHandles) => VNodeChild;
}

/** The bar and the panel it opens into, dragged and resized as one surface. */
export const DockedSurface = view<DockedSurfaceProps>(
  "DockedSurface",
  {
    renderBar: null,
    dock: null,
    isOpen: null,
    onClose: null,
    renderPanel: null,
  },
  (props) => {
    const snap = useSnapDrag(() => ({
      dock: props.dock,
      isOpen: props.isOpen,
    }));
    const resize = usePanelResize(() => ({
      dock: props.dock,
      surfaceRef: snap.value.surfaceRef,
    }));
    const sheet = useSheetDrag(() => ({
      dock: props.dock,
      onClose: props.onClose,
      surfaceRef: snap.value.surfaceRef,
    }));
    return () => {
      const { gripProps, surfaceRef } = snap.value;
      return (
        <Surface
          dock={props.dock}
          elementRef={surfaceRef}
          isOpen={props.isOpen}
          resize={resize.value}
        >
          {props.renderBar(gripProps)}
          {props.renderPanel({ grip: gripProps, sheet: sheet.value })}
        </Surface>
      );
    };
  }
);
