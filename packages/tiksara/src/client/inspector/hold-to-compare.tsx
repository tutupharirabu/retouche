import { shallowRef } from "vue";

import type { OverrideInstance } from "../overrides/scan-overrides";
import { stripOverride } from "../overrides/strip/strip-override";
import { afterRender } from "../view/after-render";
import { view } from "../view/view";

const HOLD_KEYS = new Set([" ", "Enter"]);

interface HoldToCompareProps {
  instance: OverrideInstance;
  onHoldChange: (isHolding: boolean) => void;
}

function useHold(props: HoldToCompareProps) {
  let restoreRef: (() => void) | null = null;
  const isHeld = shallowRef(false);

  afterRender(
    () => [props.onHoldChange] as const,
    ([onHoldChange]) =>
      () => {
        const restore = restoreRef;
        restoreRef = null;
        if (restore) {
          queueMicrotask(restore);
          onHoldChange(false);
        }
      }
  );

  const end = () => {
    const restore = restoreRef;
    if (!restore) {
      return;
    }
    restoreRef = null;
    restore();
    isHeld.value = false;
    props.onHoldChange(false);
  };

  const start = () => {
    if (restoreRef) {
      return;
    }
    props.onHoldChange(true);
    restoreRef = stripOverride(props.instance);
    isHeld.value = true;
  };

  return { end, isHeld, start };
}

export const HoldToCompare = view<HoldToCompareProps>(
  "HoldToCompare",
  { instance: null, onHoldChange: null },
  (props) => {
    const { end, isHeld, start } = useHold(props);
    const onKeydown = (event: KeyboardEvent) => {
      if (HOLD_KEYS.has(event.key)) {
        event.preventDefault();
        if (!event.repeat) {
          start();
        }
      }
    };
    return () => (
      <button
        aria-pressed={isHeld.value}
        class="dt-btn"
        onBlur={end}
        onKeydown={onKeydown}
        onKeyup={(event) => {
          if (HOLD_KEYS.has(event.key)) {
            end();
          }
        }}
        onLostpointercapture={end}
        onPointerdown={(event) => {
          if (
            event.button === 0 &&
            event.currentTarget instanceof HTMLElement
          ) {
            event.currentTarget.setPointerCapture(event.pointerId);
            start();
          }
        }}
        onPointerup={end}
        title={
          props.instance.kind === "element"
            ? "Shows the text token's own values while held"
            : "Shows the component without this call site's overrides while held"
        }
        type="button"
      >
        <span>Hold to compare</span>
      </button>
    );
  }
);
