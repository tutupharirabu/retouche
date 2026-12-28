import { computed, type ComputedRef, type Ref } from "vue";

import { clampPanelWidth, PANEL_WIDTH } from "../dock-geometry";
import type { Dock } from "../use-dock";

export interface ResizeProps {
  "aria-keyshortcuts": string;
  onDblclick: () => void;
  onKeydown: (event: KeyboardEvent) => void;
  onLostpointercapture: () => void;
  onPointerdown: (event: PointerEvent) => void;
  onPointermove: (event: PointerEvent) => void;
  onPointerup: () => void;
}

interface PanelResizeOptions {
  dock: Dock;
  surfaceRef: Readonly<Ref<HTMLDivElement | null>>;
}

const KEY_STEP = 24;
const KEY_DIRECTIONS = new Map([
  ["ArrowLeft", -1],
  ["ArrowRight", 1],
]);
const RESIZE_KEYS = [...KEY_DIRECTIONS.keys()].join(" ");

interface ResizeDrag {
  /** Null until the pointer moves: a press alone keeps the stored width, which a narrow window can show smaller. */
  dragged: number | null;
  pointerX: number;
  width: number;
}

function capturePointer(event: PointerEvent): void {
  const target = event.currentTarget;
  if (target instanceof Element) {
    target.setPointerCapture(event.pointerId);
  }
}

function startResize(surface: HTMLElement, event: PointerEvent): ResizeDrag {
  capturePointer(event);
  surface.dataset.resizing = "true";
  const { width } = surface.getBoundingClientRect();
  return { dragged: null, pointerX: event.clientX, width };
}

function draggedWidth(drag: ResizeDrag, travel: number): number | null {
  return travel === 0 && drag.dragged === null
    ? null
    : clampPanelWidth(drag.width + travel);
}

function endDrag(
  released: ResizeDrag | null,
  options: PanelResizeOptions
): void {
  const { dock, surfaceRef } = options;
  const surface = surfaceRef.value;
  if (surface === null || released === null) {
    return;
  }
  delete surface.dataset.resizing;
  if (released.dragged !== null) {
    dock.resizeTo(released.dragged);
  }
}

function resizeByKey(event: KeyboardEvent, dock: Dock): void {
  const direction = KEY_DIRECTIONS.get(event.key);
  if (direction === undefined) {
    return;
  }
  event.preventDefault();
  const outward = dock.side === "right" ? -1 : 1;
  dock.resizeTo(dock.width + direction * outward * KEY_STEP);
}

export function usePanelResize(
  options: () => PanelResizeOptions
): ComputedRef<ResizeProps> {
  let drag: ResizeDrag | null = null;

  const release = (): void => {
    const current = options();
    const released = drag;
    drag = null;
    endDrag(released, current);
  };

  const onDblclick = (): void => {
    options().dock.resizeTo(PANEL_WIDTH.default);
  };

  const onKeydown = (event: KeyboardEvent): void => {
    resizeByKey(event, options().dock);
  };

  const onPointerdown = (event: PointerEvent): void => {
    const surface = options().surfaceRef.value;
    if (surface !== null && event.button === 0) {
      drag = startResize(surface, event);
    }
  };

  const onPointermove = (event: PointerEvent): void => {
    const { dock } = options();
    const active = drag;
    if (active === null) {
      return;
    }
    const outward = dock.side === "right" ? -1 : 1;
    const travel = (event.clientX - active.pointerX) * outward;
    active.dragged = draggedWidth(active, travel);
    dock.previewWidth(active.dragged ?? dock.width);
  };

  return computed<ResizeProps>(() => ({
    "aria-keyshortcuts": RESIZE_KEYS,
    onDblclick,
    onKeydown,
    onLostpointercapture: release,
    onPointerdown,
    onPointermove,
    onPointerup: release,
  }));
}
