import { view } from "../../../view/view";
import type { Voice } from "../../voice";
import { voiceReason } from "../problem/voice-problem";
import { devTrays } from "./pickers/dev-trays";
import { VoiceComposer } from "./voice-composer";

interface DevComposerProps {
  voice: Voice;
}

/** The composer on localhost, whose trays pick what listens and which agent writes. */
export const DevComposer = view<DevComposerProps>(
  "DevComposer",
  { voice: null },
  (props) => () => {
    const { voice } = props;
    return (
      <VoiceComposer
        reason={voiceReason(voice)}
        views={devTrays(voice)}
        voice={voice}
      />
    );
  }
);
