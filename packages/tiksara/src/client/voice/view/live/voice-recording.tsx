import { attached } from "../../../view/attached";
import { view } from "../../../view/view";
import { useHeldSpace } from "../../page/use-held-space";
import {
  PHASE_TRAITS,
  type Recorder,
  type RecorderPhase,
  type VoiceFeed,
} from "../../voice";
import { LiveCaption, SpaceHint } from "./live-caption";
import { PointedChip } from "./pointed-chip";

interface RecordingLook {
  caption: string | null;
  isBusy: boolean;
  isPointing: boolean;
}

const RECORDING_LOOKS: Record<RecorderPhase, RecordingLook | null> = {
  idle: null,
  paused: { caption: "Paused", isBusy: false, isPointing: false },
  recording: { caption: null, isBusy: false, isPointing: true },
  starting: {
    caption: "Waiting for the microphone…",
    isBusy: true,
    isPointing: true,
  },
};

const followsLevel = (feed: VoiceFeed) => (node: HTMLElement | null) => {
  if (!node) {
    return;
  }
  const show = () => {
    node.style.setProperty("--level", feed.read().level.toFixed(2));
  };
  show();
  return feed.subscribe(show);
};

export const VoiceRecording = view<{ voice: Recorder }>(
  "VoiceRecording",
  { voice: null },
  (props) => {
    const isHeld = useHeldSpace(
      () => PHASE_TRAITS[props.voice.phase].isHearing
    );
    return () => {
      const { feed, naming, phase } = props.voice;
      const { isHearing } = PHASE_TRAITS[phase];
      const look = RECORDING_LOOKS[phase];
      if (look === null) {
        return null;
      }
      return (
        <section
          aria-busy={look.isBusy}
          aria-label="Recording"
          class="dt-voice-live"
          data-phase={phase}
          {...attached(followsLevel(feed))}
        >
          {look.caption === null ? (
            <LiveCaption feed={feed} />
          ) : (
            <p class="dt-voice-caption" data-quiet="true">
              {look.caption}
            </p>
          )}
          <p class="dt-voice-live-meta">
            {look.isPointing && <PointedChip feed={feed} naming={naming} />}
            {isHearing && (
              <span class="dt-voice-hold" data-held={isHeld.value}>
                <SpaceHint isHeld={isHeld.value} />
              </span>
            )}
          </p>
        </section>
      );
    };
  }
);
