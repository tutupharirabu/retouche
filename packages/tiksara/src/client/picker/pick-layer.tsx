import {
  computed,
  type ComputedRef,
  type Ref,
  shallowRef,
  type VNodeChild,
} from "vue";

import { ElementOutline } from "../dots/element-outline";
import { afterRender } from "../view/after-render";
import { view } from "../view/view";
import { type AreaDrag, createAreaDrag } from "./aim/area-drag";
import { isAimKey, pageElementAt } from "./aim/element-walk";
import { isTextField } from "./aim/keyboard";
import { type ElementNaming, useElementName } from "./element/element-naming";
import { type AreaPan, panThrough, scrollThrough } from "./scroll-through";
import { type Aim, useAim } from "./use-aim";

/** What picking an element does, for whoever puts the layer over the page. */
export interface Picking {
  /** Tried before the layer's own keys. True when it used the key. */
  handleKey?: (event: KeyboardEvent, aimed: Element | null) => boolean;
  /** What a pick with Shift does. Without it, Shift changes nothing. */
  inspect?: (element: Element) => void;
  naming: ElementNaming;
  /** The element whose note is open, or null. */
  noted: Element | null;
  onRest?: (element: Element) => void;
  pick: (element: Element) => void;
  pickNothing: () => void;
}

interface PickSession {
  areaDrag: AreaDrag;
  pan: AreaPan;
  pointer: { clientX: number; clientY: number } | null;
}

interface Pick {
  aim: Aim;
  picking: Picking;
  session: PickSession;
}

function pickOrInspect(
  { inspect, pick }: Picking,
  element: Element,
  { shiftKey }: { shiftKey: boolean }
): void {
  if (shiftKey && inspect !== undefined) {
    inspect(element);
  } else {
    pick(element);
  }
}

function onAimKey(event: KeyboardEvent, { aim, picking, session }: Pick): void {
  const { aimed } = aim;
  const hasModifier = event.altKey || event.ctrlKey || event.metaKey;
  if (event.isComposing) {
    return;
  }
  if (picking.handleKey?.(event, aimed) === true) {
    event.preventDefault();
    return;
  }
  if (hasModifier) {
    return;
  }
  if (aimed && event.key === "Enter") {
    pickOrInspect(picking, aimed, event);
  } else if (isAimKey(event.key)) {
    session.pointer = null;
    aim.step(event.key, event.shiftKey);
  } else {
    return;
  }
  event.preventDefault();
}

type Listen = <Type extends keyof HTMLElementEventMap>(
  type: Type,
  listener: (event: HTMLElementEventMap[Type]) => void
) => void;

function pickElement(
  { aim, picking }: Pick,
  element: Element,
  event: MouseEvent
): void {
  aim.aimAt(element);
  pickOrInspect(picking, element, event);
}

function aimByPointer(on: Listen, pick: Pick): void {
  const { aim, session } = pick;
  const { areaDrag } = session;
  on("pointerdown", (event) => {
    areaDrag.press(event);
    aim.aimAt(pageElementAt(event));
  });
  on("pointermove", (event) => {
    const dragged = areaDrag.move(event);
    const { clientX, clientY } = event;
    session.pointer = dragged ? null : { clientX, clientY };
    aim.aimAt(dragged ? dragged.match : pageElementAt(event));
  });
  on("pointerup", (event) => {
    const dropped = areaDrag.release()?.match;
    if (dropped) {
      pickElement(pick, dropped, event);
    }
  });
  on("pointercancel", () => {
    areaDrag.release();
  });
  on("pointerleave", (event) => {
    if (event.pointerType === "mouse") {
      session.pointer = null;
      aim.aimAt(null);
    }
  });
}

function listenOnLayer(layer: HTMLElement, pick: Pick): () => void {
  const { aim, picking, session } = pick;
  const listening = new AbortController();
  const { signal } = listening;
  const on: Listen = (type, listener) => {
    layer.addEventListener(type, listener, { signal });
  };
  aimByPointer(on, pick);
  on("wheel", scrollThrough);
  panThrough(layer, { pan: session.pan, signal });
  on("click", (event) => {
    if (session.areaDrag.claimClick()) {
      return;
    }
    const element = pageElementAt(event);
    if (element) {
      pickElement(pick, element, event);
    } else {
      picking.pickNothing();
    }
  });
  on("keydown", (event) => {
    onAimKey(event, pick);
  });
  const followPointer = () => {
    if (session.pointer) {
      aim.aimAt(pageElementAt(session.pointer));
    }
  };
  window.addEventListener("scroll", followPointer, {
    capture: true,
    passive: true,
    signal,
  });
  return () => {
    listening.abort();
  };
}

function reclaimFocus(layer: HTMLElement, { noted }: Picking): () => void {
  const root = layer.getRootNode();
  const reclaim = ({ target }: Event) => {
    const isChrome = target !== layer && !isTextField(target);
    if (noted === null && isChrome) {
      layer.focus({ preventScroll: true });
    }
  };
  root.addEventListener("focusin", reclaim);
  return () => {
    root.removeEventListener("focusin", reclaim);
  };
}

interface PickRefs {
  layerRef: Readonly<Ref<HTMLDivElement | null>>;
  marqueeRef: Readonly<Ref<HTMLDivElement | null>>;
}

function usePickEvents(
  picking: () => Picking,
  aim: ComputedRef<Aim>
): PickRefs {
  const layerRef = shallowRef<HTMLDivElement | null>(null);
  const marqueeRef = shallowRef<HTMLDivElement | null>(null);
  let sessionRef: PickSession | null = null;
  const hasCard = computed(() => picking().noted !== null);
  afterRender(
    () => [hasCard.value],
    ([hasCardValue]) => {
      if (!hasCardValue) {
        layerRef.value?.focus({ preventScroll: true });
      }
    }
  );

  afterRender(
    () => [aim.value, picking()],
    ([currentAim, currentPicking]) => {
      const layer = layerRef.value;
      const marquee = marqueeRef.value;
      if (!(layer && marquee)) {
        return;
      }
      const session = sessionRef ?? {
        areaDrag: createAreaDrag(marquee),
        pan: { area: null, last: null },
        pointer: null,
      };
      sessionRef = session;
      const stopListening = listenOnLayer(layer, {
        aim: currentAim,
        picking: currentPicking,
        session,
      });
      const stopReclaiming = reclaimFocus(layer, currentPicking);
      return () => {
        stopListening();
        stopReclaiming();
      };
    }
  );

  return { layerRef, marqueeRef };
}

interface AimLabelProps {
  component: string | null;
  element: Element;
}

export const AimLabel = view<AimLabelProps>(
  "AimLabel",
  { component: null, element: null },
  (props) => () => {
    const { component, element } = props;
    return component === null ? (
      `<${element.localName}>`
    ) : (
      <>
        {component}
        <span class="dt-outline-tag">{element.localName}</span>
      </>
    );
  }
);

interface PickLayerProps {
  picking: Picking;
}

interface PickLayerState {
  aimed: ComputedRef<Element | null>;
  component: ComputedRef<string | null>;
  layerRef: Readonly<Ref<HTMLDivElement | null>>;
  marqueeRef: Readonly<Ref<HTMLDivElement | null>>;
  props: PickLayerProps;
}

function renderPickLayer(state: PickLayerState): VNodeChild {
  const { aimed, component, layerRef, marqueeRef, props } = state;
  const { picking } = props;
  const currentAim = aimed.value;
  const shown = currentAim === picking.noted ? null : currentAim;
  return (
    <div
      aria-label="Pick an element on the page"
      class="dt-pick"
      data-noting={picking.noted !== null}
      ref={layerRef}
      role="application"
      tabindex={-1}
    >
      <ElementOutline
        kind="pick"
        {...(shown
          ? {
              label: () => (
                <AimLabel component={component.value} element={shown} />
              ),
            }
          : {})}
        layerRef={layerRef}
        node={shown}
        tone="override"
      />
      <div aria-hidden="true" class="dt-marquee" hidden ref={marqueeRef} />
      <span aria-live="polite" class="dt-sr-only">
        {currentAim &&
          `${component.value ?? ""} ${currentAim.localName}`.trim()}
      </span>
    </div>
  );
}

export const PickLayer = view<PickLayerProps>(
  "PickLayer",
  { picking: null },
  (props) => {
    const aim = useAim((element) => {
      props.picking.onRest?.(element);
    });
    const { layerRef, marqueeRef } = usePickEvents(() => props.picking, aim);
    const aimed = computed(() => aim.value.aimed);
    const component = useElementName(props.picking.naming, () => aimed.value);

    return () =>
      renderPickLayer({ aimed, component, layerRef, marqueeRef, props });
  }
);
