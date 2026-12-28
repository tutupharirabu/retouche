import {
  type CSSProperties,
  type ComputedRef,
  type Ref,
  type ShallowRef,
  computed,
  defineComponent,
  shallowRef,
  type VNodeChild,
} from "vue";

import { cssPixels } from "../../css-pixels";
import { ElementOutline } from "../../dots/element-outline";
import { onPageLayoutChange, useIsScrolling } from "../../dots/page-layout";
import { type ClipCache, clippedBox, isCovered } from "../../dots/visible-box";
import { presence } from "../../motion/presence";
import {
  Tooltip,
  type TooltipTriggerProps,
} from "../../shell/floating/tooltip";
import { claimLostFocus } from "../../shell/focused-element";
import { useHeldWhileHovered } from "../../shell/hover-target";
import { afterRender } from "../../view/after-render";
import { attached } from "../../view/attached";
import { view } from "../../view/view";
import { visibleViewport } from "../aim/visible-viewport";

export interface MarkedNote<Id extends number | string> {
  element: Element;
  id: Id;
  text: string;
}

interface MarkerAnchor {
  id: number | string;
  isClipped: boolean;
  x: number;
  y: number;
}

const MARKER_SPACING = 24;
const MARKER_GAP = 6;
const VIEWPORT_EDGE = 6;
const FALLBACK_LINE = 22;
const WIDE_FROM = 10;
const PIN_WIDTH = { narrow: 22, wide: 29 } as const;
const NOTE_GAP = 4;

function collides(placed: MarkerAnchor[], x: number, y: number): boolean {
  return placed.some(
    (other) =>
      !other.isClipped &&
      Math.abs(other.x - x) < MARKER_SPACING &&
      Math.abs(other.y - y) < MARKER_SPACING
  );
}

function pinWidth(number: number): number {
  return number < WIDE_FROM ? PIN_WIDTH.narrow : PIN_WIDTH.wide;
}

function firstLineMiddle(element: Element, rect: DOMRect): number {
  const style = getComputedStyle(element);
  const inset = cssPixels(style.paddingTop) + cssPixels(style.borderTopWidth);
  const lineHeight =
    [cssPixels(style.lineHeight), cssPixels(style.fontSize) * 1.2].find(
      (height) => height > 0
    ) ?? FALLBACK_LINE;
  const line = Math.min(lineHeight, Math.max(rect.height - inset, 0));
  return rect.top + inset + line / 2;
}

function freeX(
  placed: MarkerAnchor[],
  anchor: { floor: number; x: number; y: number }
): number {
  const { floor, y } = anchor;
  let x = Math.max(anchor.x, floor);
  while (collides(placed, x, y) && x - MARKER_SPACING >= floor) {
    x -= MARKER_SPACING;
  }
  while (collides(placed, x, y)) {
    x += MARKER_SPACING;
  }
  return x;
}

type AnyNote = MarkedNote<number | string>;

function measure(notes: readonly AnyNote[], origin: DOMRect): MarkerAnchor[] {
  const placed: MarkerAnchor[] = [];
  const edge = visibleViewport().left - origin.left + VIEWPORT_EDGE;
  const clips: ClipCache = new Map();
  for (const [index, { element, id }] of notes.entries()) {
    const placement = element.isConnected ? clippedBox(element, clips) : null;
    if (!placement) {
      continue;
    }
    const { box, seen } = placement;
    const rect = seen ?? box;
    const middle = firstLineMiddle(element, rect);
    const y = middle - origin.top;
    const x = freeX(placed, {
      floor: edge + pinWidth(index + 1),
      x: rect.left - origin.left - MARKER_GAP,
      y,
    });
    const isClipped = !seen || isCovered(element, seen.left + 1, middle);
    placed.push({ id, isClipped, x, y });
  }
  return placed;
}

function sameAnchor(anchor: MarkerAnchor, other: MarkerAnchor | undefined) {
  return (
    other !== undefined &&
    anchor.id === other.id &&
    anchor.isClipped === other.isClipped &&
    Math.round(anchor.x) === Math.round(other.x) &&
    Math.round(anchor.y) === Math.round(other.y)
  );
}

function sameAnchors(a: MarkerAnchor[], b: MarkerAnchor[]): boolean {
  return (
    a.length === b.length &&
    a.every((anchor, index) => sameAnchor(anchor, b[index]))
  );
}

function useMarkerAnchors(
  layerRef: Readonly<Ref<HTMLElement | null>>,
  notes: () => readonly AnyNote[]
): ComputedRef<MarkerAnchor[]> {
  const anchors = shallowRef<MarkerAnchor[]>([]);
  let published: MarkerAnchor[] = anchors.value;
  const update = () => {
    const layer = layerRef.value;
    if (!layer) {
      return;
    }
    const next = measure(notes(), layer.getBoundingClientRect());
    if (!sameAnchors(published, next)) {
      published = next;
      anchors.value = next;
    }
  };
  afterRender(
    () => [layerRef.value, notes()] as const,
    () => {
      update();
      return onPageLayoutChange(update);
    }
  );
  return computed(() => anchors.value);
}

function markerStyle({ isClipped, x, y }: MarkerAnchor): CSSProperties {
  return {
    translate: `${x}px ${y}px`,
    visibility: isClipped ? "hidden" : undefined,
  };
}

function useFocusAfterEditing(
  isEditing: () => boolean,
  isPicking: () => boolean
): Readonly<ShallowRef<HTMLButtonElement | null>> {
  const buttonRef = shallowRef<HTMLButtonElement | null>(null);
  let wasEditing = isEditing();
  afterRender(
    () => [isEditing(), isPicking()] as const,
    ([editing, picking]) => {
      if (wasEditing && !editing && !picking) {
        claimLostFocus(buttonRef.value);
      }
      wasEditing = editing;
    }
  );
  return buttonRef;
}

interface MarkerProps {
  anchor: MarkerAnchor;
  isEditing: boolean;
  isOut: boolean;
  isPicking: boolean;
  number: number;
  onHover: (isHovered: boolean) => void;
  onOpen: () => void;
  text: string;
}

interface MarkerInteraction {
  onFocusin: () => void;
  onFocusout: () => void;
  onPointerout: (event: PointerEvent) => void;
  onPointerover: () => void;
}

interface MarkerState {
  buttonRef: Readonly<ShallowRef<HTMLButtonElement | null>>;
  hover: MarkerInteraction;
  place: ComputedRef<MarkerAnchor>;
}

function useMarkerState(props: MarkerProps): MarkerState {
  const buttonRef = useFocusAfterEditing(
    () => props.isEditing,
    () => props.isPicking
  );
  const [place, hover] = useHeldWhileHovered(
    () => props.anchor,
    (isHovered) => {
      props.onHover(isHovered);
    }
  );
  return { buttonRef, hover, place };
}

function markerButton(
  triggerProps: TooltipTriggerProps,
  props: MarkerProps,
  state: MarkerState
): VNodeChild {
  const { isEditing, number, onOpen, text } = props;
  const { buttonRef, hover } = state;
  return (
    <button
      {...triggerProps}
      {...hover}
      aria-expanded={isEditing}
      aria-label={`Note ${number}: ${text}`}
      class="dt-marker-pin"
      onClick={onOpen}
      onFocusin={() => {
        triggerProps.onFocusin();
        hover.onFocusin();
      }}
      onFocusout={() => {
        triggerProps.onFocusout();
        hover.onFocusout();
      }}
      ref={buttonRef}
      type="button"
    >
      <span>{number}</span>
    </button>
  );
}

function renderMarker(props: MarkerProps, state: MarkerState): VNodeChild {
  const { anchor, isEditing, isOut, number, text } = props;
  const { place } = state;
  const style = markerStyle({
    ...anchor,
    x: place.value.x,
    y: place.value.y,
  });
  return (
    <span
      class="dt-marker"
      data-out={isOut}
      data-wide={number >= WIDE_FROM}
      inert={isOut}
      {...attached(presence)}
      style={style}
    >
      <Tooltip
        align="start"
        collisionPadding={VIEWPORT_EDGE}
        delay={0}
        isDisabled={isEditing}
        isPopupHoverable={false}
        popupClass="dt-tip dt-marker-note"
        side="top"
        sideOffset={NOTE_GAP}
        tip={() => text}
        trigger={(triggerProps) => markerButton(triggerProps, props, state)}
      />
    </span>
  );
}

const Marker = view<MarkerProps>(
  "Marker",
  {
    anchor: null,
    isEditing: null,
    isOut: null,
    isPicking: null,
    number: null,
    onHover: null,
    onOpen: null,
    text: null,
  },
  (props) => {
    const state = useMarkerState(props);
    return () => renderMarker(props, state);
  }
);

interface NoteMarkersProps<Id extends number | string> {
  isPicking: boolean;
  layerRef: Readonly<Ref<HTMLElement | null>>;
  list: readonly MarkedNote<Id>[];
  /** The element whose note is open, or null. */
  noted: Element | null;
  onOpen: (note: MarkedNote<Id>) => void;
  /** The note being edited, or null. */
  openId: Id | null;
}

export const NoteMarkers = defineComponent(
  <Id extends number | string>(props: NoteMarkersProps<Id>) => {
    const anchors = useMarkerAnchors(props.layerRef, () => props.list);
    const isScrolling = useIsScrolling();
    const hovered = shallowRef<MarkedNote<Id> | null>(null);

    return () => {
      const { isPicking, list, noted, onOpen, openId } = props;
      const hoveredNote = hovered.value;
      const shownHover =
        hoveredNote &&
        list.includes(hoveredNote) &&
        hoveredNote.element !== noted
          ? hoveredNote.element
          : null;
      const scrolling = isScrolling.value;
      return (
        <>
          <ElementOutline
            kind="hover"
            layerRef={props.layerRef}
            node={shownHover}
            tone="note"
          />
          {anchors.value.map((anchor) => {
            const index = list.findIndex(({ id }) => id === anchor.id);
            const note = list[index];
            return (
              note && (
                <Marker
                  anchor={anchor}
                  isEditing={note.id === openId}
                  isOut={scrolling(note.element)}
                  isPicking={isPicking}
                  key={note.id}
                  number={index + 1}
                  onHover={(isHovered) => {
                    hovered.value = isHovered ? note : null;
                  }}
                  onOpen={() => {
                    onOpen(note);
                  }}
                  text={note.text}
                />
              )
            );
          })}
        </>
      );
    };
  },
  {
    name: "NoteMarkers",
    props: ["isPicking", "layerRef", "list", "noted", "onOpen", "openId"],
  }
);
