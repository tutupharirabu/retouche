import { shallowRef, Teleport, useId } from "vue";

import { hoverTarget } from "../../../shell/hover-target";
import { OrbMicIcon, PauseIcon, ResumeIcon } from "../../../shell/icons";
import { attached } from "../../../view/attached";
import { view } from "../../../view/view";
import { primeWave } from "../../page/wave/wave-page";
import {
  PHASE_TRAITS,
  type Recorder,
  type RecorderPhase,
  type VoiceFeed,
} from "../../voice";
import { Timer } from "../live/live-values";
import { ProblemReason, type Reason } from "../problem/problem-reason";
import { closesOnEscape } from "../tray-dismiss";
import { DOCK_OPEN_PROPERTY } from "./composer-styles";
import { EdgeGlow } from "./glow/edge-glow";
import { OrbBall } from "./orb/orb-ball";
import {
  ComposerTrays,
  TrayButton,
  type Trays,
  type TrayViews,
  useRemedyTray,
  useTrays,
} from "./pickers/composer-tray";

export const START_NAME = "Start recording";
export const RECORD_MORE_NAME = "Record more";
export const STOP_NAME = "Stop recording";
export const PAUSE_NAME = "Pause";
export const RESUME_NAME = "Resume";

interface RecordFace {
  action: () => void;
  isBlocked: boolean;
  name: string;
}

type SideButton = "pause" | "resume" | "waiting";

const primedOnIntent = (isStart: boolean) =>
  hoverTarget((isHovered) => {
    if (isStart && isHovered) {
      primeWave();
    }
  });

interface ComposerLook {
  isGlowing: boolean;
  side: SideButton | null;
}

const COMPOSER_LOOKS: Record<RecorderPhase, ComposerLook> = {
  idle: { isGlowing: false, side: null },
  paused: { isGlowing: false, side: "resume" },
  recording: { isGlowing: true, side: "pause" },
  starting: { isGlowing: true, side: "waiting" },
};

function faceOf(voice: Recorder): RecordFace {
  const { actions, isBlocked, phase, session } = voice;
  if (PHASE_TRAITS[phase].isUnderway) {
    return { action: actions.stop, isBlocked: false, name: STOP_NAME };
  }
  if ((session?.passages.length ?? 0) > 0) {
    return { action: actions.resume, isBlocked, name: RECORD_MORE_NAME };
  }
  return { action: actions.start, isBlocked, name: START_NAME };
}

interface SideButtonProps {
  isNamed: boolean;
  side: SideButton;
  voice: Recorder;
}

// Alone on its side, Pause carries its name; beside the listening picker it is an icon.
const SideButtonView = view<SideButtonProps>(
  "SideButtonView",
  { isNamed: null, side: null, voice: null },
  (props) => () => {
    const { actions } = props.voice;
    const isResume = props.side === "resume";
    const name = isResume ? RESUME_NAME : PAUSE_NAME;
    return (
      <button
        aria-label={name}
        class={props.isNamed ? "dt-voice-picker" : "icon-btn"}
        disabled={
          props.side === "waiting" || (isResume && props.voice.isBlocked)
        }
        onClick={isResume ? actions.resume : actions.pause}
        {...primedOnIntent(isResume)}
        title={name}
        type="button"
      >
        {isResume ? <ResumeIcon /> : <PauseIcon />}
        {props.isNamed && <span class="dt-voice-picker-label">{name}</span>}
      </button>
    );
  }
);

interface OrbButtonProps {
  face: RecordFace;
  feed: VoiceFeed;
  isLive: boolean;
  reasonId: string | undefined;
}

// While recording, the time sits in the notch under the stop square.
const OrbButton = view<OrbButtonProps>(
  "OrbButton",
  { face: null, feed: null, isLive: null, reasonId: null },
  (props) => () => (
    <button
      aria-describedby={props.reasonId}
      aria-label={props.face.name}
      class={props.isLive ? "dt-voice-orb dt-voice-live-stop" : "dt-voice-orb"}
      disabled={props.face.isBlocked}
      onClick={props.face.action}
      title={props.face.name}
      {...primedOnIntent(!props.isLive)}
      type="button"
    >
      <OrbBall />
      <OrbMicIcon />
      <span aria-hidden="true" class="dt-voice-orb-stop" />
      <span aria-hidden="true" class="dt-voice-orb-time">
        <Timer feed={props.feed} />
      </span>
    </button>
  )
);

interface ComposerRowProps {
  reasonId: string | undefined;
  setTrayHost: (host: HTMLElement | null) => void;
  trays: Trays;
  views: TrayViews;
  voice: Recorder;
}

const ComposerRow = view<ComposerRowProps>(
  "ComposerRow",
  {
    reasonId: null,
    setTrayHost: null,
    trays: null,
    views: null,
    voice: null,
  },
  (props) => () => {
    const { feed, phase } = props.voice;
    const { side } = COMPOSER_LOOKS[phase];
    const { agent, listening } = props.views;
    return (
      <div class="dt-voice-composer-row">
        <span
          class="dt-voice-tray-host"
          ref={(element) => {
            props.setTrayHost(element instanceof HTMLElement ? element : null);
          }}
        />
        <span aria-hidden="true" class="dt-voice-dock">
          <span class="dt-voice-dock-fill" />
        </span>
        <div class="dt-voice-composer-bar">
          <span class="dt-voice-composer-start">
            {side !== null && (
              <SideButtonView
                isNamed={!listening.isOffered}
                side={side}
                voice={props.voice}
              />
            )}
            {listening.isOffered && (
              <TrayButton id="listening" trays={props.trays} view={listening} />
            )}
          </span>
          <OrbButton
            face={faceOf(props.voice)}
            feed={feed}
            isLive={PHASE_TRAITS[phase].isUnderway}
            reasonId={props.reasonId}
          />
          <span class="dt-voice-composer-end">
            {agent.isOffered && (
              <TrayButton id="agent" trays={props.trays} view={agent} />
            )}
          </span>
        </div>
      </div>
    );
  }
);

interface VoiceComposerProps {
  reason: Reason | null;
  views: TrayViews;
  voice: Recorder;
}

export const VoiceComposer = view<VoiceComposerProps>(
  "VoiceComposer",
  { reason: null, views: null, voice: null },
  (props) => {
    const reasonId = useId();
    const trays = useTrays(() => props.views);
    const trayHost = shallowRef<HTMLElement | null>(null);
    useRemedyTray(
      () => trays.value,
      () => props.views,
      () => props.voice
    );
    const setTrayHost = (host: HTMLElement | null) => {
      trayHost.value = host;
    };
    return () => {
      const { reason, views, voice } = props;
      const { feed, phase } = voice;
      return (
        <div
          aria-label="Recorder"
          class="dt-voice-composer"
          data-phase={phase}
          {...attached(closesOnEscape(() => trays.value))}
          role="group"
        >
          <Teleport to={document.head}>
            <style>{DOCK_OPEN_PROPERTY}</style>
          </Teleport>
          <EdgeGlow feed={feed} isOn={COMPOSER_LOOKS[phase].isGlowing} />
          <ComposerTrays
            host={trayHost.value}
            trays={trays.value}
            views={views}
          >
            <ComposerRow
              reasonId={reason === null ? undefined : reasonId}
              setTrayHost={setTrayHost}
              trays={trays.value}
              views={views}
              voice={voice}
            />
            {reason !== null && <ProblemReason id={reasonId} {...reason} />}
          </ComposerTrays>
        </div>
      );
    };
  }
);
