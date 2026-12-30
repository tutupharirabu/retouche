import { computed, type ComputedRef, type Ref } from "vue";

import {
  type Edge,
  landingPoint,
  recentSamples,
  restingSheet,
  rubberBand,
  type Sample,
  sheetShare,
  type SheetDetent,
  throwVelocity,
} from "../dock-geometry";
import type { Dock } from "../use-dock";
import { releaseSamples, sampleOf } from "./use-snap-drag";

export interface SheetHandleProps {
  "aria-keyshortcuts": string;
  "aria-label": string;
  onClick: (event: MouseEvent) => void;
  onKeydown: (event: KeyboardEvent) => void;
  onLostpointercapture: () => void;
  onPointerdown: (event: PointerEvent) => void;
  onPointermove: (event: PointerEvent) => void;
  onPointerup: (event: PointerEvent) => void;
}

interface SheetDrag {
  from: number;
  hasMoved: boolean;
  pointerY: number;
  samples: Sample[];
  share: number;
}

interface SheetOptions {
  dock: Dock;
  onClose: () => void;
  surfaceRef: Readonly<Ref<HTMLDivElement | null>>;
}

type PointerHandlers = Pick<
  SheetHandleProps,
  "onLostpointercapture" | "onPointerdown" | "onPointermove" | "onPointerup"
>;

const TAP_SLOP = 6;
const GROWTH: Record<Edge, number> = { bottom: -1, top: 1 };
const KEY_DETENTS: Record<Edge, Map<string, SheetDetent>> = {
  bottom: new Map([
    ["ArrowDown", "half"],
    ["ArrowUp", "full"],
  ]),
  top: new Map([
    ["ArrowDown", "full"],
    ["ArrowUp", "half"],
  ]),
};

function capturePointer(event: PointerEvent): void {
  const target = event.currentTarget;
  if (target instanceof Element) {
    target.setPointerCapture(event.pointerId);
  }
}

function followHandle(
  drag: SheetDrag,
  event: PointerEvent,
  growth: number
): void {
  const travel = (event.clientY - drag.pointerY) * growth;
  const height = window.innerHeight;
  const grown = rubberBand(drag.from * height + travel, {
    max: sheetShare("full", height) * height,
    min: 0,
  });
  drag.share = grown / height;
  if (Math.abs(travel) > TAP_SLOP) {
    drag.hasMoved = true;
  }
  drag.samples = recentSamples(drag.samples, sampleOf(event));
}

function landingShare(
  drag: SheetDrag,
  samples: Sample[],
  growth: number
): number {
  const speed = (throwVelocity(samples).y * growth) / window.innerHeight;
  return landingPoint({ x: 0, y: drag.share }, { x: 0, y: speed }).y;
}

function startDrag(event: PointerEvent, dock: Dock): SheetDrag {
  capturePointer(event);
  const share = sheetShare(dock.sheet, window.innerHeight);
  return {
    from: share,
    hasMoved: false,
    pointerY: event.clientY,
    samples: [],
    share,
  };
}

function settle(
  released: SheetDrag,
  event: PointerEvent | null,
  options: SheetOptions
): void {
  const { dock, onClose } = options;
  const samples = releaseSamples(released.samples, event);
  const detent = restingSheet(
    landingShare(released, samples, GROWTH[dock.edge]),
    window.innerHeight
  );
  dock.fitSheet(detent ?? dock.sheet);
  if (detent === null) {
    onClose();
  }
}

interface HandlePointer {
  handlers: PointerHandlers;
  isDragged: () => boolean;
}

function useHandlePointer(options: () => SheetOptions): HandlePointer {
  let drag: SheetDrag | null = null;
  let wasDragged = false;

  const release = (event: PointerEvent | null): void => {
    const current = options();
    const surface = current.surfaceRef.value;
    const released = drag;
    drag = null;
    if (surface === null || released === null) {
      return;
    }
    delete surface.dataset.resizing;
    wasDragged = released.hasMoved;
    settle(released, event, current);
  };

  const handlers: PointerHandlers = {
    onLostpointercapture: () => {
      release(null);
    },
    onPointerdown: (event) => {
      const { dock, surfaceRef } = options();
      const surface = surfaceRef.value;
      if (surface !== null && event.button === 0) {
        surface.dataset.resizing = "true";
        drag = startDrag(event, dock);
      }
    },
    onPointermove: (event) => {
      const { dock } = options();
      const active = drag;
      if (active !== null) {
        followHandle(active, event, GROWTH[dock.edge]);
        dock.previewSheet(active.share);
      }
    },
    onPointerup: release,
  };
  return {
    handlers,
    isDragged: () => wasDragged,
  };
}

export function useSheetDrag(
  options: () => SheetOptions
): ComputedRef<SheetHandleProps> {
  const { handlers, isDragged } = useHandlePointer(options);

  const onClick = (event: MouseEvent): void => {
    const { dock } = options();
    if (event.detail === 0 || !isDragged()) {
      dock.fitSheet(dock.sheet === "full" ? "half" : "full");
    }
  };

  const onKeydown = (event: KeyboardEvent): void => {
    const { dock } = options();
    const detent = KEY_DETENTS[dock.edge].get(event.key);
    if (detent !== undefined) {
      event.preventDefault();
      dock.fitSheet(detent);
    }
  };

  return computed<SheetHandleProps>(() => {
    const { dock } = options();
    return {
      "aria-keyshortcuts": "ArrowUp ArrowDown",
      "aria-label": dock.sheet === "full" ? "Shrink panel" : "Expand panel",
      onClick,
      onKeydown,
      ...handlers,
    };
  });
}
