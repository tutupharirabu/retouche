import { shallowRef, type ShallowRef } from "vue";

import { cssPixels } from "../../../css-pixels";
import { REDUCED_MOTION } from "../../../styles/tokens";
import type { Point } from "../../../surface/dock-geometry";
import { afterRender } from "../../../view/after-render";
import { attached } from "../../../view/attached";
import { view } from "../../../view/view";
import { RECORDING_MARKS } from "../../view/live/live-styles";
import { type ArmedWave, armWave } from "./play-wave";
import { WAVE_TUNING } from "./wave-tuning";

function centerOf(box: DOMRect): Point {
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

export function originOf(canvas: HTMLCanvasElement): Point {
  const root = canvas.closest(".dt");
  for (const selector of RECORDING_MARKS) {
    for (const mark of root?.querySelectorAll(selector) ?? []) {
      const box = mark.getBoundingClientRect();
      if (box.width > 0) {
        return centerOf(box);
      }
    }
  }
  return { x: canvas.clientWidth / 2, y: canvas.clientHeight / 2 };
}

export function cornerOf(canvas: HTMLCanvasElement): number {
  const stage = canvas.closest(".dt")?.querySelector(".dt-stage");
  return stage ? cssPixels(getComputedStyle(stage).getPropertyValue("--r")) : 0;
}

export type WaveState = "ending" | "launched" | "waiting";

function attachWave(
  element: HTMLElement,
  isPlayed: ShallowRef<boolean>,
  keep: (wave: ArmedWave | null) => void
): (() => void) | undefined {
  if (!(element instanceof HTMLCanvasElement)) {
    return;
  }
  const canvas = element;
  const wave = armWave(canvas, {
    kept: () => [
      ...(canvas.closest(".dt")?.querySelectorAll(".dt-surface") ?? []),
    ],
    onEnd: () => {
      isPlayed.value = true;
    },
    origin: () => originOf(canvas),
    speed: 1,
    tuning: { ...WAVE_TUNING, cornerRadius: cornerOf(canvas) },
  });
  keep(wave);
  return () => {
    wave.stop();
    keep(null);
  };
}

export const RecordWave = view<{ state: WaveState }>(
  "RecordWave",
  { state: null },
  (props) => {
    const isPlayed = shallowRef(props.state === "ending");
    let armed: ArmedWave | null = null;
    afterRender(
      () => [props.state],
      ([state]) => {
        if (state === "launched") {
          armed?.launch();
        }
      }
    );
    const attach = (element: HTMLElement) =>
      attachWave(element, isPlayed, (wave) => {
        armed = wave;
      });
    return () => {
      const { state } = props;
      if (isPlayed.value || matchMedia(REDUCED_MOTION).matches) {
        return null;
      }
      return (
        <canvas
          aria-hidden="true"
          class="dt-voice-wave"
          data-ending={state === "ending"}
          onTransitionend={(event: TransitionEvent) => {
            if (state === "ending" && event.target === event.currentTarget) {
              isPlayed.value = true;
            }
          }}
          {...attached(attach)}
        />
      );
    };
  }
);
