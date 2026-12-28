import { computed } from "vue";

import { useElementName } from "../../picker/element/element-naming";
import { AimLabel } from "../../picker/pick-layer";
import { view } from "../../view/view";
import { useLive } from "../view/live/live-values";
import { PHASE_TRAITS, type Recorder, type RecorderPhase } from "../voice";
import { PointedOutline } from "./pointed-outline";
import { useHeldSpace } from "./use-held-space";
import { RecordWave, type WaveState } from "./wave/record-wave";

const PAGE_WAVES: Record<RecorderPhase, WaveState> = {
  idle: "ending",
  paused: "ending",
  recording: "launched",
  starting: "waiting",
};

export const VoicePageLayer = view<{ voice: Recorder }>(
  "VoicePageLayer",
  { voice: null },
  (props) => {
    const isHearing = () => PHASE_TRAITS[props.voice.phase].isHearing;
    const pointed = useLive(
      () => props.voice.feed,
      (live) => live.pointed
    );
    const isHidden = useHeldSpace(isHearing);
    const shown = computed(() =>
      isHearing() && !isHidden.value ? pointed.value : null
    );
    const component = useElementName(props.voice.naming, () => shown.value);
    return () => {
      const { phase, recordStarts } = props.voice;
      const element = shown.value;
      return (
        <>
          <PointedOutline
            label={
              element &&
              (() => <AimLabel component={component.value} element={element} />)
            }
            node={element}
          />
          {recordStarts > 0 && (
            <RecordWave key={recordStarts} state={PAGE_WAVES[phase]} />
          )}
        </>
      );
    };
  }
);
