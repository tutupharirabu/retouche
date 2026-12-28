import { onBeforeUnmount, shallowRef, Teleport, type VNodeChild } from "vue";

import { attached, type ElementHooks } from "../../view/attached";
import { view } from "../../view/view";
import { type Placing, UNPLACED, usePlacement } from "./use-placement";
import { usePopupLayer } from "./use-popup-layer";
import { phaseMarks, usePopupPhase } from "./use-popup-phase";

const HOVER_DELAY_MS = 600;
// Time to cross the gap between the trigger and its tip.
const CROSSING_MS = 120;
const UNTOUCHABLE = { ...UNPLACED, pointerEvents: "none" } as const;

/** Spread on the element the tip is about. */
export interface TooltipTriggerProps extends ElementHooks {
  "data-popup-open": "" | undefined;
  onClick: () => void;
  onFocusin: () => void;
  onFocusout: () => void;
  onKeydown: (event: KeyboardEvent) => void;
  onMouseenter: () => void;
  onMouseleave: () => void;
  onPointerenter: (event: PointerEvent) => void;
}

interface TooltipProps extends Omit<Placing, "staysPut"> {
  delay?: number;
  isDisabled?: boolean;
  /** Keeps the closed tip in the DOM, for what it describes. */
  isKept?: boolean;
  isPopupHoverable?: boolean;
  popupClass: string;
  popupId?: string;
  tip: () => VNodeChild;
  trigger: (props: TooltipTriggerProps) => VNodeChild;
}

interface HoverIntent {
  close: () => void;
  enter: () => void;
  isOpen: () => boolean;
  leave: () => void;
  open: () => void;
}

function useHoverIntent(props: TooltipProps): HoverIntent {
  const isWanted = shallowRef(false);
  let timer = 0;
  const set = (isOpen: boolean, afterMs = 0) => {
    window.clearTimeout(timer);
    if (afterMs === 0) {
      isWanted.value = isOpen;
      return;
    }
    timer = window.setTimeout(() => {
      isWanted.value = isOpen;
    }, afterMs);
  };
  onBeforeUnmount(() => {
    window.clearTimeout(timer);
  });
  return {
    close: () => {
      set(false);
    },
    enter: () => {
      set(true, isWanted.value ? 0 : (props.delay ?? HOVER_DELAY_MS));
    },
    isOpen: () => isWanted.value && props.isDisabled !== true,
    leave: () => {
      set(false, props.isPopupHoverable === false ? 0 : CROSSING_MS);
    },
    open: () => {
      set(true);
    },
  };
}

function triggerHandlers(intent: HoverIntent) {
  let isTouched = false;
  return {
    onClick: intent.open,
    onFocusin: intent.open,
    onFocusout: intent.close,
    onKeydown: (event: KeyboardEvent) => {
      if (event.key === "Escape" && intent.isOpen()) {
        event.stopPropagation();
        event.preventDefault();
        intent.close();
      }
    },
    onMouseenter: () => {
      if (!isTouched) {
        intent.enter();
      }
    },
    onMouseleave: intent.leave,
    // A tap is followed by mouse events that no pointer hovers with.
    onPointerenter: ({ pointerType }: PointerEvent) => {
      isTouched = pointerType === "touch";
    },
  };
}

const TOOLTIP_PROPS = {
  align: null,
  alignOffset: null,
  collisionPadding: null,
  delay: null,
  isDisabled: null,
  isKept: null,
  isPopupHoverable: null,
  popupClass: null,
  popupId: null,
  side: null,
  sideOffset: null,
  tip: null,
  trigger: null,
};

interface TipProps extends TooltipProps {
  anchor: HTMLElement | null;
  intent: HoverIntent;
  layer: HTMLElement;
}

const Tip = view<TipProps>(
  "Tip",
  { ...TOOLTIP_PROPS, anchor: null, intent: null, layer: null },
  (props) => {
    const popup = shallowRef<HTMLElement | null>(null);
    const positioner = shallowRef<HTMLElement | null>(null);
    const phase = usePopupPhase(() => props.intent.isOpen(), popup);
    const side = usePlacement({
      anchor: () => props.anchor,
      isShown: () => phase.value !== null,
      placing: () => props,
      positioner,
    });
    return () => {
      const { intent, isPopupHoverable, popupClass, popupId } = props;
      if (phase.value === null && props.isKept !== true) {
        return null;
      }
      return (
        <Teleport to={props.layer}>
          <div
            hidden={phase.value === null}
            onMouseenter={intent.open}
            onMouseleave={intent.leave}
            ref={positioner}
            role="presentation"
            style={isPopupHoverable === false ? UNTOUCHABLE : UNPLACED}
          >
            <div
              aria-hidden={popupId === undefined ? true : undefined}
              class={popupClass}
              data-side={side.value}
              id={popupId}
              ref={popup}
              role={popupId === undefined ? undefined : "tooltip"}
              {...phaseMarks(phase.value)}
            >
              {props.tip()}
            </div>
          </div>
        </Teleport>
      );
    };
  }
);

/** Shows `tip` beside its trigger while that is hovered or focused, and once it is pressed. */
export const Tooltip = view<TooltipProps>("Tooltip", TOOLTIP_PROPS, (props) => {
  const layer = usePopupLayer();
  const anchor = shallowRef<HTMLElement | null>(null);
  const intent = useHoverIntent(props);
  const handlers = {
    ...triggerHandlers(intent),
    ...attached((element) => {
      anchor.value = element;
    }),
  };
  return () => (
    <>
      {props.trigger({
        ...handlers,
        "data-popup-open": intent.isOpen() ? "" : undefined,
      })}
      {layer.value && (
        <Tip
          {...props}
          anchor={anchor.value}
          intent={intent}
          layer={layer.value}
        />
      )}
    </>
  );
});
