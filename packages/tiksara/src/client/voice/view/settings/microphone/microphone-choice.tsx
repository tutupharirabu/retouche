import { shallowRef } from "vue";

import { view } from "../../../../view/view";
import type { MicMeter } from "../../../record/mic-level";
import type { Voice } from "../../../voice";
import { LevelBars } from "../../live/live-values";
import { PROBLEM_HINTS } from "../../problem/voice-problem";
import { SelectField } from "../select/select-field";
import { type MicTest, useMicTest } from "./use-mic-test";

export const MICROPHONE_NAME = "Microphone";
export const TEST_MICROPHONE_NAME = "Test microphone";
const SYSTEM_DEFAULT_NAME = "System default";

// The meter only answers when read, so it is read once a frame.
function trackMeterLevel(
  meter: MicMeter,
  show: (level: number) => void
): () => void {
  let request = 0;
  const tick = () => {
    show(meter.read());
    request = requestAnimationFrame(tick);
  };
  tick();
  return () => {
    cancelAnimationFrame(request);
  };
}

interface MicLevelProps {
  onAsk: () => void;
  test: MicTest | null;
}

const MicLevel = view<MicLevelProps>(
  "MicLevel",
  { onAsk: null, test: null },
  (props) => () => {
    const meter = props.test?.meter ?? null;
    if (meter !== null) {
      return <LevelBars track={(show) => trackMeterLevel(meter, show)} />;
    }
    return props.test?.isAllowed === false && props.test.problem === null ? (
      <button
        aria-label={TEST_MICROPHONE_NAME}
        class="dt-voice-link"
        onClick={props.onAsk}
        type="button"
      >
        Test
      </button>
    ) : null;
  }
);

export const MicrophoneChoice = view<{ voice: Voice }>(
  "MicrophoneChoice",
  { voice: null },
  (props) => {
    const isAsked = shallowRef(false);
    const test = useMicTest(
      () => props.voice.preferences.microphone,
      () => isAsked.value
    );
    return () => {
      const { voice } = props;
      const { microphone } = voice.preferences;
      const current = test.value;
      const microphones = current?.microphones ?? [];
      const problem = current?.problem ?? null;
      const isListed = microphones.some(({ id }) => id === microphone);
      return (
        <div class="dt-voice-mic">
          <SelectField
            about={null}
            aside={() => (
              <MicLevel
                onAsk={() => {
                  isAsked.value = true;
                }}
                test={current}
              />
            )}
            name={MICROPHONE_NAME}
            onPick={(id) => {
              voice.actions.setPreferences({
                microphone: id === "" ? null : id,
              });
            }}
            options={[
              { label: SYSTEM_DEFAULT_NAME, value: "" },
              ...microphones.map(({ id, label }) => ({ label, value: id })),
            ]}
            value={isListed && microphone !== null ? microphone : ""}
          />
          {problem !== null && (
            <p class="dt-voice-hint" role="alert">
              {PROBLEM_HINTS[problem]}
            </p>
          )}
        </div>
      );
    };
  }
);
