import type { Ref } from "vue";
import { computed, shallowRef } from "vue";

import { reviewItems } from "../../voice/review-items";
import { presence } from "../motion/presence";
import { claimLostFocus } from "../shell/focused-element";
import { MicIcon, ResumeIcon, StopIcon } from "../shell/icons";
import { afterRender } from "../view/after-render";
import { attached } from "../view/attached";
import { view } from "../view/view";
import { RESUME_NAME, STOP_NAME } from "./view/composer/voice-composer";
import { counted } from "./view/counted";
import { BarCaption } from "./view/live/live-caption";
import { LevelMeter, Timer } from "./view/live/live-values";
import {
  hasNewProblem,
  PHASE_TRAITS,
  type Recorder,
  type RecorderPhase,
} from "./voice";

export const SESSION_NAME = "Voice session";
const SESSION_HINT = `${SESSION_NAME}: talk through the page as you point at it`;

interface ToggleProps {
  isAlerting: boolean;
  isPlaceShown: boolean;
  onOpen: () => void;
  place: "bar" | "panel";
  voice: Recorder;
}

interface ToggleLook {
  face: "idle" | "live" | "paused";
  isBusy: boolean;
}

const TOGGLE_LOOKS: Record<RecorderPhase, ToggleLook> = {
  idle: { face: "idle", isBusy: false },
  paused: { face: "paused", isBusy: false },
  recording: { face: "live", isBusy: false },
  starting: { face: "idle", isBusy: true },
};

const BarIdleFace = view<{ count: number; isAlerting: boolean }>(
  "BarIdleFace",
  { count: null, isAlerting: null },
  (props) => () => {
    const { count, isAlerting } = props;
    return (
      <>
        <MicIcon />
        {isAlerting && <span class="dt-voice-alert" {...attached(presence)} />}
        {!isAlerting && count > 0 && (
          <span class="dt-count">
            <span key={count} {...attached(presence)}>
              {count}
            </span>
          </span>
        )}
      </>
    );
  }
);

const PausedFace = view("PausedFace", {}, () => () => (
  <>
    <span aria-hidden="true" class="dt-voice-rec" />
    <span class="dt-voice-paused">Paused</span>
  </>
));

const BarLiveFace = view<Pick<Recorder, "feed">>(
  "BarLiveFace",
  { feed: null },
  (props) => () => {
    const { feed } = props;
    return (
      <>
        <span aria-hidden="true" class="dt-voice-rec" />
        <Timer feed={feed} />
        <LevelMeter feed={feed} />
        <BarCaption feed={feed} />
      </>
    );
  }
);

/* The tab reads the same in both views, so switching views never resizes the switch. The clock and stop live in the session view. */
const PanelFace = view<{
  isAlerting: boolean;
  isTab: boolean;
  phase: RecorderPhase;
}>(
  "PanelFace",
  { isAlerting: null, isTab: null, phase: null },
  (props) => () => {
    const { isAlerting, isTab, phase } = props;
    const isRecorderOn = TOGGLE_LOOKS[phase].face !== "idle";
    return (
      <>
        {isRecorderOn && <span aria-hidden="true" class="dt-voice-rec" />}
        <span class="dt-voice-label">Session</span>
        {isAlerting && !(isTab || isRecorderOn) && (
          <span class="dt-voice-alert" {...attached(presence)} />
        )}
      </>
    );
  }
);

function mainLabel(
  phase: RecorderPhase,
  isAlerting: boolean,
  count: number
): string {
  if (PHASE_TRAITS[phase].isUnderway) {
    return `${SESSION_NAME}: ${phase}`;
  }
  if (isAlerting) {
    return `${SESSION_NAME}: needs attention`;
  }
  return count > 0
    ? `${SESSION_NAME}: ${counted(count, "item")}`
    : SESSION_NAME;
}

const BarFace = view<
  Pick<ToggleProps, "isAlerting" | "voice"> & { count: number }
>("BarFace", { count: null, isAlerting: null, voice: null }, (props) => () => {
  const { count, isAlerting, voice } = props;
  const { face } = TOGGLE_LOOKS[voice.phase];
  if (face === "idle") {
    return <BarIdleFace count={count} isAlerting={isAlerting} />;
  }
  return face === "paused" ? <PausedFace /> : <BarLiveFace feed={voice.feed} />;
});

const MainButton = view<
  ToggleProps & { elementRef: Ref<HTMLButtonElement | null> }
>(
  "MainButton",
  {
    elementRef: null,
    isAlerting: null,
    isPlaceShown: null,
    onOpen: null,
    place: null,
    voice: null,
  },
  (props) => () => {
    const { elementRef, isAlerting, isPlaceShown, onOpen, place, voice } =
      props;
    const { phase, session } = voice;
    const isTab = place === "panel" && isPlaceShown;
    const count = session && place === "bar" ? reviewItems(session).length : 0;
    const label = mainLabel(phase, isAlerting, count);
    return (
      <button
        aria-busy={TOGGLE_LOOKS[phase].isBusy}
        aria-label={label}
        aria-pressed={place === "panel" ? isTab : undefined}
        class={
          place === "panel" ? "dt-tab dt-voice-main" : "icon-btn dt-voice-main"
        }
        onClick={onOpen}
        ref={elementRef}
        title={label === SESSION_NAME ? SESSION_HINT : label}
        type="button"
      >
        {place === "panel" ? (
          <PanelFace isAlerting={isAlerting} isTab={isTab} phase={phase} />
        ) : (
          <BarFace count={count} isAlerting={isAlerting} voice={voice} />
        )}
      </button>
    );
  }
);

const LiveButtons = view<Pick<ToggleProps, "onOpen" | "voice">>(
  "LiveButtons",
  { onOpen: null, voice: null },
  (props) => () => {
    const { onOpen, voice } = props;
    const { actions, phase } = voice;
    return (
      <>
        {TOGGLE_LOOKS[phase].face === "paused" && (
          <button
            aria-label={RESUME_NAME}
            class="icon-btn"
            disabled={voice.isBlocked}
            onClick={actions.resume}
            title={RESUME_NAME}
            type="button"
            {...attached(presence)}
          >
            <ResumeIcon />
          </button>
        )}
        <button
          aria-label={STOP_NAME}
          class="icon-btn dt-voice-stop"
          onClick={() => {
            actions.stop();
            onOpen();
          }}
          title={STOP_NAME}
          type="button"
        >
          <StopIcon />
        </button>
      </>
    );
  }
);

interface VoiceToggleProps extends Omit<ToggleProps, "isAlerting"> {
  /** Whether the person has something to look at. A new problem of the recorder, unless told otherwise. */
  isAlerting?: boolean;
}

export const VoiceToggle = view<VoiceToggleProps>(
  "VoiceToggle",
  {
    isAlerting: null,
    isPlaceShown: null,
    onOpen: null,
    place: null,
    voice: null,
  },
  (props) => {
    const buttonRef = shallowRef<HTMLButtonElement | null>(null);
    const canStop = computed(() => PHASE_TRAITS[props.voice.phase].isUnderway);
    let couldStop = canStop.value;

    afterRender(
      () => [canStop.value],
      ([isUnderway]) => {
        if (couldStop && !isUnderway) {
          claimLostFocus(buttonRef.value);
        }
        couldStop = isUnderway;
      }
    );

    return () => {
      const { isPlaceShown, onOpen, place, voice } = props;
      const isAlerting = props.isAlerting ?? hasNewProblem(voice);
      const { face } = TOGGLE_LOOKS[voice.phase];
      return (
        <div
          class="dt-voice-toggle"
          data-live={face !== "idle"}
          data-phase={voice.phase}
          data-place={place}
        >
          <MainButton
            elementRef={buttonRef}
            isAlerting={isAlerting}
            isPlaceShown={isPlaceShown}
            onOpen={onOpen}
            place={place}
            voice={voice}
          />
          {canStop.value && place === "bar" && (
            <LiveButtons onOpen={onOpen} voice={voice} />
          )}
        </div>
      );
    };
  }
);
