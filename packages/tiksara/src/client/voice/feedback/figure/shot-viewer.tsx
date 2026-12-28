import { type Ref, shallowRef } from "vue";

import { morphFrom, morphTo } from "../../../motion/morph";
import { CloseIcon } from "../../../shell/icons";
import { afterRender } from "../../../view/after-render";
import { view } from "../../../view/view";
import {
  arrowTransform,
  type FigurePlan,
  MARK_STROKES,
  type ShotSize,
} from "./figure-geometry";

export const SHOT_NAME = "Screenshot";
export const CLOSE_SHOT_NAME = "Close the screenshot";

export interface ShotFigure {
  plan: FigurePlan;
  shot: ShotSize;
  url: string | undefined;
}

// Strokes in the shot's own units: the marks scale with the picture, as in the copied figure,
// and their dashes measure the drawn path, which a non-scaling stroke breaks.
const FigureMarks = view<{ figure: ShotFigure }>(
  "FigureMarks",
  { figure: null },
  (props) => () => {
    const { plan, shot } = props.figure;
    const { arrow, path, stroke } = plan;
    return (
      <svg
        aria-hidden="true"
        preserveAspectRatio="none"
        viewBox={`0 0 ${shot.width} ${shot.height}`}
      >
        <path
          class="dt-voice-mark"
          d={path}
          pathLength={1}
          stroke-width={stroke * MARK_STROKES.outline}
        />
        {arrow && (
          <path
            class="dt-voice-arrow"
            d={arrow.path}
            pathLength={1}
            stroke-width={stroke * MARK_STROKES.arrow}
            transform={arrowTransform(arrow)}
          />
        )}
      </svg>
    );
  }
);

export const ShotPicture = view<{ figure: ShotFigure }>(
  "ShotPicture",
  { figure: null },
  (props) => () => (
    <span class="dt-voice-shot">
      {props.figure.url === undefined ? (
        <span class="dt-voice-shot-wait" />
      ) : (
        <img alt="" draggable={false} src={props.figure.url} />
      )}
      <FigureMarks figure={props.figure} />
    </span>
  )
);

function useShotMorph(source: () => HTMLElement | null) {
  const dialogRef = shallowRef<HTMLDialogElement | null>(null);
  const frameRef = shallowRef<HTMLElement | null>(null);
  const isClosing = shallowRef(false);
  afterRender(
    () => [],
    () => {
      const from = source();
      dialogRef.value?.showModal();
      if (frameRef.value && from) {
        morphFrom(frameRef.value, from.getBoundingClientRect());
      }
    }
  );
  const morphBack = async () => {
    const to = source();
    if (frameRef.value && to) {
      await morphTo(frameRef.value, to.getBoundingClientRect());
    }
    dialogRef.value?.close();
  };
  const close = () => {
    isClosing.value = true;
    void morphBack();
  };
  return { close, dialogRef, frameRef, isClosing };
}

// The dialog's first button, so it takes the focus the dialog gives on open.
const CloseShot = view<{ onClose: () => void }>(
  "CloseShot",
  { onClose: null },
  (props) => () => (
    <button
      aria-label={CLOSE_SHOT_NAME}
      class="dt-shot-viewer-close"
      onClick={props.onClose}
      type="button"
    >
      <CloseIcon />
    </button>
  )
);

interface ShotViewerProps {
  figure: ShotFigure;
  onClosed: () => void;
  source: Readonly<Ref<HTMLElement | null>>;
}

export const ShotViewer = view<ShotViewerProps>(
  "ShotViewer",
  { figure: null, onClosed: null, source: null },
  (props) => {
    const morph = useShotMorph(() => props.source.value);
    const { close, dialogRef, frameRef, isClosing } = morph;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        event.preventDefault();
        close();
      }
    };
    return () => {
      const { height, width } = props.figure.shot;
      return (
        <dialog
          aria-label={SHOT_NAME}
          class="dt-shot-viewer"
          data-closing={isClosing.value}
          onCancel={(event) => {
            event.preventDefault();
            close();
          }}
          onClose={props.onClosed}
          onKeydown={closeOnEscape}
          ref={dialogRef}
        >
          <span
            class="dt-shot-viewer-frame"
            ref={frameRef}
            style={{
              aspectRatio: `${width} / ${height}`,
              width: `min(100%, calc((100dvh - 48px) * ${width / height}))`,
            }}
          >
            <ShotPicture figure={props.figure} />
            <CloseShot onClose={close} />
          </span>
          {/* A click anywhere around the picture closes it too; the button above is its named twin. */}
          <button
            aria-hidden="true"
            class="dt-shot-viewer-hit"
            onClick={close}
            tabindex={-1}
            type="button"
          />
        </dialog>
      );
    };
  }
);
