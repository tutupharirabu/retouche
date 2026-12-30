import { VOICE_MAX_IMAGES } from "../../../../protocol";
import { view } from "../../../view/view";
import type { Voice } from "../../voice";
import { SwitchField } from "./choice";
import { NumberField } from "./number-field";

export const LIVE_NAME = "Write while I talk";
export const SCREENSHOTS_NAME = "Screenshots per run";

interface WritingOptionsProps {
  voice: Voice;
}

export const WritingOptions = view<WritingOptionsProps>(
  "WritingOptions",
  { voice: null },
  (props) => () => {
    const { voice } = props;
    const { actions, preferences } = voice;
    return (
      <>
        <SwitchField
          about={() =>
            "On, feedback cards appear while you talk. Off, they appear once you stop."
          }
          isOn={preferences.isLive}
          name={LIVE_NAME}
          onToggle={(isLive) => {
            actions.setPreferences({ isLive });
          }}
        />
        <NumberField
          about={() =>
            "Each analysis run attaches up to this many screenshots of the elements you talked about. 0 attaches none. Fewer screenshots cost fewer tokens. Drag the label to change it."
          }
          max={VOICE_MAX_IMAGES}
          min={0}
          name={SCREENSHOTS_NAME}
          onChange={(images) => {
            actions.setPreferences({ images });
          }}
          value={preferences.images}
        />
      </>
    );
  }
);
