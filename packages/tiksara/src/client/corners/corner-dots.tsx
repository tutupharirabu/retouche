import { computed, type ComputedRef, type Ref, shallowRef } from "vue";

import type { Corner, Point } from "../../rules/corner-fit";
import {
  type Aim,
  aimInside,
  DotArrow,
  measurePage,
} from "../dots/arrow/dot-arrow";
import {
  isInScrollingArea,
  onSettledLayoutChange,
  useIsScrolling,
} from "../dots/page-layout";
import { type ClipCache, isCovered, visibleBox } from "../dots/visible-box";
import { presence } from "../motion/presence";
import { useHeldWhileHovered } from "../shell/hover-target";
import { afterRender } from "../view/after-render";
import { attached } from "../view/attached";
import { view } from "../view/view";
import { keyOf, pairOf, wantOf } from "./corner-text";
import type { CornerFinding } from "./measure/measure-corners";

const AIM_AT: Record<Corner, Aim> = {
  "bottom-left": "up-right",
  "bottom-right": "up-left",
  "top-left": "down-right",
  "top-right": "down-left",
};

interface CornerPoint {
  aim: Aim;
  finding: CornerFinding;
  isCovered: boolean;
  x: number;
  y: number;
}

function cornerOf(box: DOMRect, corner: Corner): Point {
  return {
    x: corner.endsWith("left") ? box.left : box.right,
    y: corner.startsWith("top") ? box.top : box.bottom,
  };
}

function isInside(box: DOMRect | null, { x, y }: Point): boolean {
  return (
    box !== null &&
    x >= box.left &&
    x <= box.right &&
    y >= box.top &&
    y <= box.bottom
  );
}

function pointsOf(corners: CornerFinding[], origin: DOMRect): CornerPoint[] {
  const page = measurePage();
  const clips: ClipCache = new Map();
  return corners.map((finding) => {
    const { element, misfit } = finding;
    const { corner } = misfit;
    const { x, y } = cornerOf(element.getBoundingClientRect(), corner);
    const inward = {
      x: x + (corner.endsWith("left") ? 1 : -1),
      y: y + (corner.startsWith("top") ? 1 : -1),
    };
    const tip = { x: x - origin.left, y: y - origin.top };
    return {
      aim: aimInside(AIM_AT[corner], tip, page),
      finding,
      isCovered:
        !isInside(visibleBox(element, clips), inward) ||
        isCovered(element, inward.x, inward.y),
      ...tip,
    };
  });
}

function isSamePoint(point: CornerPoint, before: CornerPoint): boolean {
  return (
    point.aim === before.aim &&
    point.isCovered === before.isCovered &&
    Math.round(point.x) === Math.round(before.x) &&
    Math.round(point.y) === Math.round(before.y)
  );
}

function keepUnchanged(
  befores: CornerPoint[],
  next: CornerPoint[]
): CornerPoint[] {
  const byFinding = new Map(befores.map((before) => [before.finding, before]));
  return next.map((point) => {
    const before = byFinding.get(point.finding);
    return before &&
      (isSamePoint(point, before) || isInScrollingArea(point.finding.element))
      ? before
      : point;
  });
}

function useCornerPoints(
  corners: () => CornerFinding[],
  layerRef: Readonly<Ref<HTMLElement | null>>
): ComputedRef<CornerPoint[]> {
  const points = shallowRef<CornerPoint[]>([]);
  let published: CornerPoint[] = [];

  afterRender(
    () => [corners(), layerRef] as const,
    ([currentCorners, layer]) => {
      const update = () => {
        const layerElement = layer.value;
        if (!layerElement) {
          return;
        }
        const befores = published;
        const next = keepUnchanged(
          befores,
          pointsOf(currentCorners, layerElement.getBoundingClientRect())
        );
        if (
          next.length !== befores.length ||
          next.some((point, index) => point !== befores[index])
        ) {
          published = next;
          points.value = next;
        }
      };
      update();
      return onSettledLayoutChange(update);
    }
  );

  return computed(() => points.value);
}

interface CornerDotProps {
  isOut: boolean;
  isPressed: boolean;
  onInspect: (element: Element) => void;
  point: CornerPoint;
}

const CornerDot = view<CornerDotProps>(
  "CornerDot",
  { isOut: null, isPressed: null, onInspect: null, point: null },
  (props) => {
    const [place, hover] = useHeldWhileHovered(() => props.point);
    return () => {
      const { finding } = place.value;
      return (
        <button
          aria-label={`${pairOf(finding)} ${wantOf(finding)}`}
          aria-pressed={props.isPressed}
          class="dt-dot"
          data-aim={place.value.aim}
          data-out={props.isOut}
          inert={props.isOut}
          onClick={() => {
            props.onInspect(finding.element);
          }}
          {...hover}
          {...attached(presence)}
          style={{ translate: `${place.value.x}px ${place.value.y}px` }}
          type="button"
        >
          <DotArrow seed={keyOf(finding)} />
          <svg
            aria-hidden="true"
            class="dt-dot-pin"
            fill="none"
            height={14}
            stroke="currentColor"
            stroke-linecap="round"
            stroke-width={1.6}
            viewBox="0 0 14 14"
            width={14}
          >
            <path d="M2 12V8a6 6 0 0 1 6-6h4M6 12V8a2 2 0 0 1 2-2h4" />
          </svg>
        </button>
      );
    };
  }
);

interface CornerDotsProps {
  corners: CornerFinding[];
  inspected: Element | null;
  layerRef: Readonly<Ref<HTMLElement | null>>;
  onInspect: (element: Element) => void;
}

export const CornerDots = view<CornerDotsProps>(
  "CornerDots",
  { corners: null, inspected: null, layerRef: null, onInspect: null },
  (props) => {
    const points = useCornerPoints(() => props.corners, props.layerRef);
    const isScrolling = useIsScrolling();
    return () => (
      <>
        {points.value.map((point) => (
          <CornerDot
            isOut={point.isCovered || isScrolling.value(point.finding.element)}
            isPressed={point.finding.element === props.inspected}
            key={keyOf(point.finding)}
            onInspect={props.onInspect}
            point={point}
          />
        ))}
      </>
    );
  }
);
