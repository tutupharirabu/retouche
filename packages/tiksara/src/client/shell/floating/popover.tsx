import { shallowRef, Teleport, watch } from "vue";

import { afterRender } from "../../view/after-render";
import { view } from "../../view/view";
import { focusedBeside, tabbablesIn, tabPastEnds } from "./focus-order";
import { type Placing, UNPLACED, usePlacement } from "./use-placement";
import { usePopupLayer } from "./use-popup-layer";
import { phaseMarks, usePopupPhase } from "./use-popup-phase";

export interface PopoverProps {
  anchor: () => HTMLElement | null;
  /** Takes the focus on opening, however it was opened. Without it, a press with the mouse leaves the focus alone. */
  focusFirst?: (popup: HTMLElement) => HTMLElement | null;
  /** Holds popups of its own, whose presses are not presses away. */
  hasPopups?: boolean;
  /** Where it is drawn, instead of the popup layer. */
  host?: HTMLElement | null;
  isOpen: boolean;
  /** Names it, as a dialog. */
  label?: string;
  labelledBy?: string;
  onClose: () => void;
  placing: Placing;
  popupClass: string;
  popupId: string;
  positionerClass?: string;
  /** Gets the focus back. */
  trigger: () => HTMLElement | null;
}

/** What tells assistive tech about the popover a button opens. */
export function popoverTrigger(
  isOpen: boolean,
  popupId: string,
  popup: "dialog" | "listbox" = "dialog"
) {
  return {
    "aria-controls": isOpen ? popupId : undefined,
    "aria-expanded": isOpen,
    "aria-haspopup": popup,
    "data-popup-open": isOpen ? "" : undefined,
  } as const;
}

function isOpenedWithMouse(trigger: HTMLElement | null): boolean {
  return (
    trigger !== null &&
    focusedBeside(trigger) === trigger &&
    !trigger.matches(":focus-visible")
  );
}

function useFocusHandover(
  props: PopoverProps,
  popup: () => HTMLElement | null
): void {
  watch(
    () => props.isOpen,
    (isOpen) => {
      const area = popup();
      if (!isOpen && area?.contains(focusedBeside(area)) === true) {
        props.trigger()?.focus({ preventScroll: true });
      }
    }
  );
  afterRender(
    () => [props.isOpen ? popup() : null],
    ([area]) => {
      if (!area) {
        return;
      }
      if (props.focusFirst) {
        props.focusFirst(area)?.focus({ preventScroll: true });
      } else if (!isOpenedWithMouse(props.trigger())) {
        (tabbablesIn(area)[0] ?? area).focus({ preventScroll: true });
      }
    }
  );
}

/** Hears every press while there is an `area`. One in the overlay never leaves its shadow root, one on the page never enters it. */
function usePress(
  area: () => HTMLElement | null,
  onPress: (event: Event) => void
): void {
  afterRender(
    () => [area()],
    ([shown]) => {
      const roots = shown ? new Set([shown.getRootNode(), document]) : [];
      for (const root of roots) {
        root.addEventListener("pointerdown", onPress);
      }
      return () => {
        for (const root of roots) {
          root.removeEventListener("pointerdown", onPress);
        }
      };
    }
  );
}

function useDismissal(
  props: PopoverProps,
  popup: () => HTMLElement | null,
  layer: () => HTMLElement | null
) {
  const isAway = (target: EventTarget | null | undefined) => {
    const areas = [
      popup(),
      props.anchor(),
      props.trigger(),
      props.hasPopups === true ? layer() : null,
    ];
    return (
      target instanceof Node &&
      !areas.some((area) => area?.contains(target) === true)
    );
  };
  usePress(
    () => (props.isOpen ? popup() : null),
    (event) => {
      if (isAway(event.composedPath()[0])) {
        props.onClose();
      }
    }
  );
  return {
    onFocusout: ({ relatedTarget }: FocusEvent) => {
      if (props.isOpen && isAway(relatedTarget)) {
        props.onClose();
      }
    },
    onKeydown: (event: KeyboardEvent) => {
      const area = popup();
      if (event.key === "Escape" && props.isOpen) {
        event.stopPropagation();
        event.preventDefault();
        props.onClose();
      } else if (area) {
        tabPastEnds(event, area, props.trigger());
      }
    },
  };
}

/** A popup that stays open until something else is pressed, focused, or Escape is. */
export const Popover = view<PopoverProps>(
  "Popover",
  {
    anchor: null,
    focusFirst: null,
    hasPopups: null,
    host: null,
    isOpen: null,
    label: null,
    labelledBy: null,
    onClose: null,
    placing: null,
    popupClass: null,
    popupId: null,
    positionerClass: null,
    trigger: null,
  },
  (props, { slots }) => {
    const layer = usePopupLayer();
    const popup = shallowRef<HTMLElement | null>(null);
    const positioner = shallowRef<HTMLElement | null>(null);
    const phase = usePopupPhase(() => props.isOpen, popup);
    const side = usePlacement({
      anchor: () => props.anchor(),
      isShown: () => phase.value !== null,
      placing: () => props.placing,
      positioner,
    });
    const handlers = useDismissal(
      props,
      () => popup.value,
      () => layer.value
    );
    useFocusHandover(props, () => popup.value);
    return () => {
      const target = props.host === undefined ? layer.value : props.host;
      const isDialog =
        props.label !== undefined || props.labelledBy !== undefined;
      return target && phase.value !== null ? (
        <Teleport to={target}>
          <div
            class={props.positionerClass}
            ref={positioner}
            role="presentation"
            style={UNPLACED}
          >
            <div
              aria-label={props.label}
              aria-labelledby={props.labelledBy}
              class={props.popupClass}
              data-side={side.value}
              id={props.popupId}
              ref={popup}
              role={isDialog ? "dialog" : "presentation"}
              tabindex={-1}
              {...handlers}
              {...phaseMarks(phase.value)}
            >
              {slots.default?.()}
            </div>
          </div>
        </Teleport>
      ) : null;
    };
  }
);
