import { type Ref, shallowRef, watch } from "vue";

import { allFinish, animationsOf } from "../../motion/followers";
import { afterRender } from "../../view/after-render";

/** What the styles animate from and to; null while the popup is off the page. */
export type PopupPhase = "ending" | "open" | "starting" | null;

export interface PhaseMarks {
  "data-ending-style": "" | undefined;
  "data-starting-style": "" | undefined;
}

export function phaseMarks(phase: PopupPhase): PhaseMarks {
  return {
    "data-ending-style": phase === "ending" ? "" : undefined,
    "data-starting-style": phase === "starting" ? "" : undefined,
  };
}

function usePhaseEnds(
  phase: Ref<PopupPhase>,
  popup: Readonly<Ref<HTMLElement | null>>
): void {
  const leave = () => {
    if (phase.value === "ending") {
      phase.value = null;
    }
  };
  const leaveAfter = async (running: Animation[]) => {
    await allFinish(running);
    leave();
  };
  afterRender(
    () => [phase.value === "starting"],
    ([isStarting]) => {
      const frame = isStarting
        ? requestAnimationFrame(() => {
            phase.value = "open";
          })
        : 0;
      return () => {
        cancelAnimationFrame(frame);
      };
    }
  );
  afterRender(
    () => [phase.value === "ending"],
    ([isEnding]) => {
      const running = isEnding && popup.value ? animationsOf(popup.value) : [];
      if (running.length > 0) {
        void leaveAfter(running);
      } else {
        leave();
      }
    }
  );
}

/** Keeps a closing popup on the page until its exit has played. */
export function usePopupPhase(
  isOpen: () => boolean,
  popup: Readonly<Ref<HTMLElement | null>>
): Readonly<Ref<PopupPhase>> {
  const phase = shallowRef<PopupPhase>(isOpen() ? "starting" : null);
  watch(
    isOpen,
    (opens) => {
      if (opens) {
        phase.value = phase.value === null ? "starting" : "open";
      } else if (phase.value !== null) {
        phase.value = "ending";
      }
    },
    { flush: "sync" }
  );
  usePhaseEnds(phase, popup);
  return phase;
}
