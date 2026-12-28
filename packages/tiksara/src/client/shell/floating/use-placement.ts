import {
  autoUpdate,
  computePosition,
  flip,
  offset,
  type Placement,
  shift,
  size,
} from "@floating-ui/dom";
import { type CSSProperties, type Ref, shallowRef } from "vue";

import { afterRender } from "../../view/after-render";

type Align = "center" | "end" | "start";
export type Side = "bottom" | "left" | "right" | "top";

export interface Placing {
  align?: Align;
  alignOffset?: number;
  collisionPadding?: number;
  side?: Side;
  sideOffset?: number;
  /** Shrinks to the room there is on its side instead of moving away from the edges. */
  staysPut?: boolean;
}

const SIDES: readonly Side[] = ["bottom", "left", "right", "top"];
const FACING: Record<Side, string> = {
  bottom: "top",
  left: "right",
  right: "left",
  top: "bottom",
};
const ALIGNED: Record<Align, string> = {
  center: "center",
  end: "right",
  start: "left",
};

/**
 * Where a popup starts from. One object, never a new one per draw: Vue writes every key of a new style again,
 * which would undo the position.
 */
export const UNPLACED: CSSProperties = {
  left: 0,
  position: "absolute",
  top: 0,
};

function placementOf(side: Side, align: Align): Placement {
  return align === "center" ? side : `${side}-${align}`;
}

function middlewareFor(placing: Placing, positioner: HTMLElement) {
  const {
    alignOffset = 0,
    collisionPadding = 0,
    sideOffset = 0,
    staysPut = false,
  } = placing;
  return [
    offset({ alignmentAxis: alignOffset, mainAxis: sideOffset }),
    ...(staysPut
      ? []
      : [
          flip({ padding: collisionPadding }),
          shift({ padding: collisionPadding }),
        ]),
    size({
      apply: ({ availableHeight, availableWidth, rects }) => {
        const { style } = positioner;
        style.setProperty("--anchor-width", `${rects.reference.width}px`);
        style.setProperty("--available-height", `${availableHeight}px`);
        style.setProperty("--available-width", `${availableWidth}px`);
      },
      padding: collisionPadding,
    }),
  ];
}

/** Keeps `positioner` beside `anchor` while it is shown. Returns the side it ended up on. */
export function usePlacement(options: {
  anchor: () => HTMLElement | null;
  isShown: () => boolean;
  placing: () => Placing;
  positioner: Readonly<Ref<HTMLElement | null>>;
}): Readonly<Ref<Side>> {
  const { anchor, isShown, placing, positioner } = options;
  const placed = shallowRef<Side>(placing().side ?? "bottom");
  const place = async (from: HTMLElement, popup: HTMLElement) => {
    const { align = "center", side = "bottom" } = placing();
    const { placement, x, y } = await computePosition(from, popup, {
      middleware: middlewareFor(placing(), popup),
      placement: placementOf(side, align),
    });
    const landed = SIDES.find((each) => placement.startsWith(each)) ?? side;
    placed.value = landed;
    popup.style.left = `${Math.round(x)}px`;
    popup.style.top = `${Math.round(y)}px`;
    popup.style.setProperty(
      "--transform-origin",
      `${ALIGNED[align]} ${FACING[landed]}`
    );
  };
  afterRender(
    () => [isShown() ? anchor() : null, positioner.value],
    ([from, popup]) => {
      if (!(from && popup)) {
        return;
      }
      return autoUpdate(from, popup, () => {
        void place(from, popup);
      });
    }
  );
  return placed;
}
