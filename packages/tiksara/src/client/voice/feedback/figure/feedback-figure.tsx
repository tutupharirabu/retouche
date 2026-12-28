import { nextTick, onMounted, type Ref, shallowRef, useId } from "vue";

import { locationText } from "../../../../element-markdown";
import {
  type EditorId,
  elementSite,
  type VoiceElement,
  type VoiceMoment,
} from "../../../../protocol";
import { EDITOR_NAME } from "../../../code/code-panel";
import { siteEditorUrl } from "../../../code/editor-url";
import { elementTag } from "../../../panel/element-names";
import { afterRender } from "../../../view/after-render";
import { view } from "../../../view/view";
import { RETRY_NAME } from "../../view/problem/problem-reason";
import { isLanding } from "../../view/run/card-landing";
import type { Voice } from "../../voice";
import { type DevelopEnd, developInto } from "./develop/develop-loop";
import { planFigure } from "./figure-geometry";
import {
  type FigureFocus,
  focusOf,
  type OutlinePlace,
  outlinePlace,
} from "./outline-place";
import { type ShotFigure, ShotPicture, ShotViewer } from "./shot-viewer";
import { useShot } from "./use-shot";

export const FULL_SCREEN_NAME = "Show the screenshot full screen";
export const SHOT_LOST_TEXT = "The screenshot didn’t load.";
const FIT_HEIGHT = "min(56vh, 400px)";
// The tag keeps this far from the picture's edges, and hangs its 24px height plus a gap above the outline.
const TAG = { hang: "30px", inset: "6px" } as const;

type Develop = "deciding" | "developing" | DevelopEnd;

function useDevelop(
  url: string | undefined,
  picture: () => HTMLElement | null
): Ref<Develop> {
  const develop = shallowRef<Develop>(
    url === undefined ? "developing" : "deciding"
  );
  onMounted(async () => {
    // The card marks itself as landing from a draft after this figure mounts.
    await nextTick();
    const shown = picture();
    if (develop.value === "deciding" && shown) {
      develop.value = isLanding(shown) ? "developing" : "plain";
    }
  });
  return develop;
}

interface DevelopCanvasProps {
  focus: FigureFocus;
  onEnd: (end: DevelopEnd) => void;
  url: string;
}

const DevelopCanvas = view<DevelopCanvasProps>(
  "DevelopCanvas",
  { focus: null, onEnd: null, url: null },
  (props) => {
    const canvas = shallowRef<HTMLCanvasElement | null>(null);
    // Numbers, not the focus object, so drawing again never restarts the develop.
    afterRender(
      () => [canvas.value, props.focus.x, props.focus.y, props.url] as const,
      ([into, x, y, url]) => {
        if (!into) {
          return;
        }
        return developInto(into, { focus: { x, y }, url }, props.onEnd);
      }
    );
    return () => (
      <canvas aria-hidden="true" class="dt-voice-develop" ref={canvas} />
    );
  }
);

const ElementName = view<{ element: VoiceElement }>(
  "ElementName",
  { element: null },
  (props) => () => {
    const { component, tag } = props.element;
    const site = locationText(elementSite(props.element));
    return (
      <>
        <strong>{elementTag(component, tag)}</strong>
        {site !== null && <span>{site}</span>}
      </>
    );
  }
);

interface OutlineTagProps {
  element: VoiceElement;
  id: string;
  place: OutlinePlace;
}

// What the outline holds, shown while the pointer rests on the outline or focus is in the figure.
const OutlineTag = view<OutlineTagProps>(
  "OutlineTag",
  { element: null, id: null, place: null },
  (props) => () => {
    const { element, id, place } = props;
    // Above the outline, or inside the picture's top when the outline touches it.
    const edge = `max(${TAG.inset}, ${place.edge})`;
    const style = {
      left: place.align === "start" ? edge : undefined,
      maxWidth: `calc(100% - ${TAG.inset} - ${edge})`,
      right: place.align === "end" ? edge : undefined,
      top: `max(${TAG.inset}, calc(${place.box.top} - ${TAG.hang}))`,
    };
    return (
      <span aria-hidden="true" class="dt-voice-tag" id={id} style={style}>
        <ElementName element={element} />
      </span>
    );
  }
);

interface ZoomButtonProps {
  figure: ShotFigure;
  isHidden: boolean;
  onOpen: () => void;
  picture: Ref<HTMLElement | null>;
  tagId: string | undefined;
  target: OutlinePlace["box"] | null;
}

// Without an editor the outline only names the element, and a click on it still zooms.
const ZoomButton = view<ZoomButtonProps>(
  "ZoomButton",
  {
    figure: null,
    isHidden: null,
    onOpen: null,
    picture: null,
    tagId: null,
    target: null,
  },
  (props) => {
    const develop = useDevelop(props.figure.url, () => props.picture.value);
    const end = (ended: DevelopEnd) => {
      develop.value = ended;
    };
    return () => {
      const { figure, isHidden, onOpen, picture, tagId, target } = props;
      const { height, width } = figure.shot;
      const focus = focusOf(figure.plan, figure.shot);
      const style = {
        "--focus-x": `${focus.x * 100}%`,
        "--focus-y": `${focus.y * 100}%`,
        aspectRatio: `${width} / ${height}`,
      };
      return (
        <button
          aria-describedby={tagId}
          aria-haspopup="dialog"
          aria-label={FULL_SCREEN_NAME}
          class="dt-voice-zoom"
          onClick={onOpen}
          type="button"
        >
          <span
            class="dt-voice-view"
            data-develop={develop.value}
            data-hidden={isHidden}
            ref={picture}
            style={style}
          >
            <ShotPicture figure={figure} />
            {develop.value === "developing" && figure.url !== undefined && (
              <DevelopCanvas focus={focus} onEnd={end} url={figure.url} />
            )}
            {target && <span class="dt-voice-target" style={target} />}
          </span>
        </button>
      );
    };
  }
);

interface PointedProps {
  editorHref: string | null;
  element: VoiceElement;
}

const OutlineOver = view<PointedProps & OutlineTagProps>(
  "OutlineOver",
  { editorHref: null, element: null, id: null, place: null },
  (props) => () => {
    const { editorHref, element, id, place } = props;
    return (
      <>
        {/* A link can't sit inside the zoom button, so it lies over the picture beside it. */}
        {editorHref !== null && (
          <a
            aria-describedby={id}
            aria-label={EDITOR_NAME}
            class="dt-voice-target"
            href={editorHref}
            style={place.box}
          />
        )}
        <OutlineTag element={element} id={id} place={place} />
      </>
    );
  }
);

// Without an outline to hover, the element is named in a line of its own.
const PointedLine = view<PointedProps>(
  "PointedLine",
  { editorHref: null, element: null },
  (props) => () => {
    const { editorHref, element } = props;
    return editorHref === null ? (
      <p class="dt-voice-pointed">
        <ElementName element={element} />
      </p>
    ) : (
      <a class="dt-voice-pointed" href={editorHref} title={EDITOR_NAME}>
        <ElementName element={element} />
      </a>
    );
  }
);

const OpenableFigure = view<PointedProps & { figure: ShotFigure }>(
  "OpenableFigure",
  { editorHref: null, element: null, figure: null },
  (props) => {
    const isOpen = shallowRef(false);
    const picture = shallowRef<HTMLElement | null>(null);
    const tagId = useId();
    const show = (opens: boolean) => () => {
      isOpen.value = opens;
    };
    return () => {
      const { editorHref, element, figure } = props;
      const { height, width } = figure.shot;
      const place = outlinePlace(figure.plan, figure.shot);
      const pointed = { editorHref, element };
      return (
        <>
          <div
            class="dt-voice-figure"
            style={{
              width: `min(100%, calc(${FIT_HEIGHT} * ${width / height}))`,
            }}
          >
            <ZoomButton
              figure={figure}
              isHidden={isOpen.value}
              onOpen={show(true)}
              picture={picture}
              tagId={place === null ? undefined : tagId}
              target={place !== null && editorHref === null ? place.box : null}
            />
            {place !== null && (
              <OutlineOver {...pointed} id={tagId} place={place} />
            )}
          </div>
          {place === null && <PointedLine {...pointed} />}
          {isOpen.value && (
            <ShotViewer
              figure={figure}
              onClosed={show(false)}
              source={picture}
            />
          )}
        </>
      );
    };
  }
);

const LostShot = view<{ onRetry: () => void }>(
  "LostShot",
  { onRetry: null },
  (props) => () => (
    <p class="dt-voice-hint dt-voice-shot-lost">
      {SHOT_LOST_TEXT}
      <button class="dt-voice-link" onClick={props.onRetry} type="button">
        {RETRY_NAME}
      </button>
    </p>
  )
);

interface FeedbackFigureProps {
  editor: EditorId | null;
  moment: VoiceMoment;
  seed: string;
  voice: Voice;
}

export const FeedbackFigure = view<FeedbackFigureProps>(
  "FeedbackFigure",
  { editor: null, moment: null, seed: null, voice: null },
  (props) => {
    const shown = useShot(
      () => props.voice,
      () => props.moment.shotId
    );
    return () => {
      const { editor, moment, seed } = props;
      const { isLost, retry, shot, url } = shown.value;
      const { element } = moment;
      const editorHref = siteEditorUrl(editor, elementSite(element));
      if (!shot || isLost) {
        return (
          <>
            <PointedLine editorHref={editorHref} element={element} />
            {isLost && <LostShot onRetry={retry} />}
          </>
        );
      }
      return (
        <OpenableFigure
          editorHref={editorHref}
          element={element}
          figure={{ plan: planFigure({ moment, seed, shot }), shot, url }}
        />
      );
    };
  }
);
