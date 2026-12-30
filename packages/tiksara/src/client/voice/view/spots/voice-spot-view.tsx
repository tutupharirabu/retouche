import type { EditorId } from "../../../../protocol";
import type { VoiceSpot } from "../../../use-layer-navigation";
import { view } from "../../../view/view";
import type { Voice } from "../../voice";
import { DevComposer } from "../composer/dev-composer";
import { DevHistory } from "../history/dev-history";
import { shownSpot } from "./voice-head";
import { VoiceView } from "./voice-view";

interface VoiceSpotViewProps {
  editor: EditorId | null;
  onSpot: (spot: VoiceSpot) => void;
  spot: VoiceSpot;
  voice: Voice;
}

export const VoiceSpotView = view<VoiceSpotViewProps>(
  "VoiceSpotView",
  { editor: null, onSpot: null, spot: null, voice: null },
  (props) => () => {
    const { editor, onSpot, spot, voice } = props;
    const shown = shownSpot(spot, voice);
    return (
      <>
        {shown === "history" ? (
          <DevHistory
            onOpened={() => {
              onSpot("session");
            }}
            voice={voice}
          />
        ) : (
          <VoiceView editor={editor} voice={voice} />
        )}
        <DevComposer voice={voice} />
      </>
    );
  }
);
