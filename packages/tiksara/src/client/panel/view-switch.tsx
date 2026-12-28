import { TabGlide } from "../tabs/tab-glide";
import type { LayerNavigation } from "../use-layer-navigation";
import { view } from "../view/view";
import type { Voice } from "../voice/voice";
import { VoiceToggle } from "../voice/voice-toggle";

export const REVIEW_NAME = "Review";

interface ViewSwitchProps {
  navigation: LayerNavigation;
  voice: Voice;
}

export const ViewSwitch = view<ViewSwitchProps>(
  "ViewSwitch",
  { navigation: null, voice: null },
  (props) => () => {
    const { navigation, voice } = props;
    if (!voice.isOffered) {
      return null;
    }
    return (
      <>
        <TabGlide />
        <button
          aria-pressed={!navigation.isVoice}
          class="dt-tab"
          onClick={navigation.showOverrides}
          type="button"
        >
          {REVIEW_NAME}
        </button>
        <VoiceToggle
          isPlaceShown={navigation.isVoice}
          onOpen={navigation.openVoice}
          place="panel"
          voice={voice}
        />
      </>
    );
  }
);
