import {
  computed,
  type ComputedRef,
  nextTick,
  type Ref,
  shallowRef,
} from "vue";

import {
  type Edge,
  landingPoint,
  nearestPlacement,
  type Placement,
  type Point,
  type Range,
  recentSamples,
  rubberBand,
  type Sample,
  type Side,
  throwVelocity,
  type Viewport,
} from "../dock-geometry";
import { type Dock, slidePage } from "../use-dock";

interface Drag {
  bounds: { x: Range; y: Range };
  offset: Point;
  pointer: Point;
  samples: Sample[];
}

export interface GripProps {
  "aria-keyshortcuts": string;
  onKeydown: (event: KeyboardEvent) => void;
  onLostpointercapture: () => void;
  onPointerdown: (event: PointerEvent) => void;
  onPointermove: (event: PointerEvent) => void;
  onPointerup: (event: PointerEvent) => void;
}

const KEY_EDGES = new Map<string, Edge>([
  ["ArrowDown", "bottom"],
  ["ArrowUp", "top"],
]);
const KEY_SIDES = new Map<string, Side>([
  ["ArrowLeft", "left"],
  ["ArrowRight", "right"],
]);
const SIDE_KEYS = [...KEY_SIDES.keys()].join(" ");
const PLACE_KEYS = [...KEY_SIDES.keys(), ...KEY_EDGES.keys()].join(" ");

function capturePointer(event: PointerEvent): void {
  const target = event.currentTarget;
  if (target instanceof Element) {
    target.setPointerCapture(event.pointerId);
  }
}

function offsetOf(surface: HTMLElement): Point {
  const [x = 0, y = 0] = getComputedStyle(surface)
    .translate.split(" ")
    .map(Number.parseFloat);
  return { x: Number.isNaN(x) ? 0 : x, y: Number.isNaN(y) ? 0 : y };
}

function viewport(): Viewport {
  const { clientHeight, clientWidth } = document.documentElement;
  return { height: clientHeight, width: clientWidth };
}

function beginDrag(surface: HTMLElement, event: PointerEvent): Drag {
  capturePointer(event);
  const offset = offsetOf(surface);
  surface.style.transition = "none";
  surface.style.translate = `${offset.x}px ${offset.y}px`;
  surface.dataset.dragging = "true";
  const rect = surface.getBoundingClientRect();
  const { height, width } = viewport();
  return {
    bounds: {
      x: { max: offset.x + width - rect.right, min: offset.x - rect.left },
      y: { max: offset.y + height - rect.bottom, min: offset.y - rect.top },
    },
    offset,
    pointer: { x: event.clientX, y: event.clientY },
    samples: [],
  };
}

export function sampleOf(event: PointerEvent): Sample {
  return { time: event.timeStamp, x: event.clientX, y: event.clientY };
}

function followPointer(
  surface: HTMLElement,
  drag: Drag,
  event: PointerEvent
): void {
  const x = drag.offset.x + event.clientX - drag.pointer.x;
  const y = drag.offset.y + event.clientY - drag.pointer.y;
  surface.style.translate = `${rubberBand(x, drag.bounds.x)}px ${rubberBand(y, drag.bounds.y)}px`;
  drag.samples = recentSamples(drag.samples, sampleOf(event));
}

export function releaseSamples(
  samples: Sample[],
  event: PointerEvent | null
): Sample[] {
  return event === null ? [] : recentSamples(samples, sampleOf(event));
}

function thrownPlacement(
  surface: HTMLElement,
  released: Drag,
  event: PointerEvent | null
): Placement {
  const velocity = throwVelocity(releaseSamples(released.samples, event));
  const rect = surface.getBoundingClientRect();
  const center = {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
  };
  return nearestPlacement(
    landingPoint(center, velocity),
    viewport(),
    rect.width
  );
}

// FLIP: land in the new place at once, then the transition plays the offset back to zero.
async function glideTo(
  surface: HTMLElement,
  dock: Dock,
  placement: Partial<Placement>
): Promise<void> {
  const from = surface.getBoundingClientRect();
  surface.style.transition = "none";
  surface.style.translate = "";
  dock.moveTo(placement);
  await nextTick();
  const to = surface.getBoundingClientRect();
  surface.style.translate = `${from.left - to.left}px ${from.top - to.top}px`;
  surface.getBoundingClientRect();
  surface.style.transition = "";
  surface.style.translate = "";
  delete surface.dataset.dragging;
}

function land(
  surface: HTMLElement,
  dock: Dock,
  placement: Partial<Placement>
): void {
  const glide = (): void => {
    void glideTo(surface, dock, placement);
  };
  const { roomSide } = dock;
  if (
    roomSide !== null &&
    placement.side !== undefined &&
    placement.side !== roomSide
  ) {
    slidePage(glide);
    return;
  }
  glide();
}

function droppedPlacement(
  thrown: Placement,
  isOpen: boolean
): Partial<Placement> {
  if (isOpen) {
    return { side: thrown.side };
  }
  if (thrown.isCentered) {
    return { edge: thrown.edge, isCentered: true };
  }
  return thrown;
}

function keyedPlacement(
  key: string,
  dock: Dock,
  isOpen: boolean
): Partial<Placement> | null {
  const edge = KEY_EDGES.get(key);
  if (edge !== undefined) {
    return isOpen ? null : { edge };
  }
  const side = KEY_SIDES.get(key);
  if (side === undefined) {
    return null;
  }
  if (isOpen) {
    return { side };
  }
  const leavesCorner = !dock.isCentered && dock.side !== side;
  return leavesCorner ? { isCentered: true } : { isCentered: false, side };
}

interface SnapOptions {
  dock: Dock;
  isOpen: boolean;
}

interface SnapState {
  drag: Drag | null;
  surfaceRef: Ref<HTMLDivElement | null>;
}

interface SnapDrag {
  gripProps: GripProps;
  surfaceRef: Ref<HTMLDivElement | null>;
}

function finishDrag(
  state: SnapState,
  options: SnapOptions,
  event: PointerEvent | null
): void {
  const surface = state.surfaceRef.value;
  const released = state.drag;
  state.drag = null;
  if (surface === null || released === null) {
    return;
  }
  const thrown = thrownPlacement(surface, released, event);
  land(surface, options.dock, droppedPlacement(thrown, options.isOpen));
}

function glideByKey(
  state: SnapState,
  options: SnapOptions,
  event: KeyboardEvent
): void {
  const placement = keyedPlacement(event.key, options.dock, options.isOpen);
  const surface = state.surfaceRef.value;
  if (placement === null || surface === null) {
    return;
  }
  event.preventDefault();
  land(surface, options.dock, placement);
}

export function useSnapDrag(options: () => SnapOptions): ComputedRef<SnapDrag> {
  const surfaceRef = shallowRef<HTMLDivElement | null>(null);
  const state: SnapState = { drag: null, surfaceRef };

  const onKeydown = (event: KeyboardEvent): void => {
    glideByKey(state, options(), event);
  };

  const onLostpointercapture = (): void => {
    finishDrag(state, options(), null);
  };

  const onPointerdown = (event: PointerEvent): void => {
    const surface = surfaceRef.value;
    if (surface !== null && event.button === 0) {
      state.drag = beginDrag(surface, event);
    }
  };

  const onPointermove = (event: PointerEvent): void => {
    const surface = surfaceRef.value;
    const active = state.drag;
    if (surface !== null && active !== null) {
      followPointer(surface, active, event);
    }
  };

  const onPointerup = (event: PointerEvent): void => {
    finishDrag(state, options(), event);
  };

  return computed<SnapDrag>(() => {
    const { isOpen } = options();
    return {
      gripProps: {
        "aria-keyshortcuts": isOpen ? SIDE_KEYS : PLACE_KEYS,
        onKeydown,
        onLostpointercapture,
        onPointerdown,
        onPointermove,
        onPointerup,
      },
      surfaceRef,
    };
  });
}
