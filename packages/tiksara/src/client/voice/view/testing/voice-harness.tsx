import { shallowRef } from "vue";

import type { EditorId } from "../../../../protocol";
import { OverlayRoot } from "../../../shell/portal/overlay-root";
import type { VoiceSpot } from "../../../use-layer-navigation";
import { view } from "../../../view/view";
import type { Voice } from "../../voice";
import { NextRunTool } from "../sent/next-run";
import { voiceCrumb } from "../spots/voice-head";
import { VoiceSpotView } from "../spots/voice-spot-view";

interface VoiceHarnessProps {
  editor?: EditorId | null;
  voice: Voice;
}

function hearNoKeys() {
  return () => {};
}

export const VoiceHarness = view<VoiceHarnessProps>(
  "VoiceHarness",
  { editor: null, voice: null },
  (props) => {
    const spot = shallowRef<VoiceSpot>("session");
    const show = (next: VoiceSpot) => {
      spot.value = next;
    };
    return () => {
      const { voice } = props;
      const { back, title, tools } = voiceCrumb({
        onBack: () => {
          show("session");
        },
        onSpot: show,
        spot: spot.value,
        tool: () => <NextRunTool voice={voice} />,
        voice,
      });
      return (
        <OverlayRoot keys={hearNoKeys} theme="light">
          {back && (
            <button
              aria-label={back.name}
              onClick={back.onBack}
              type="button"
            />
          )}
          <h2>{title()}</h2>
          {tools?.()}
          <VoiceSpotView
            editor={props.editor ?? null}
            onSpot={show}
            spot={spot.value}
            voice={voice}
          />
        </OverlayRoot>
      );
    };
  }
);
