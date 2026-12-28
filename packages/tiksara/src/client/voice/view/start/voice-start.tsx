import { type VNodeChild, useId } from "vue";

import { InfoTip } from "../../../shell/info-tip";
import { view } from "../../../view/view";
import { PHASE_TRAITS, type Recorder } from "../../voice";
import { StartPicture } from "./start-picture";

export const KEEPS_NAME = "What the session keeps";

export interface Keeps {
  /** Behind the icon beside `place`. */
  detail: string;
  items: readonly string[];
  /** Where it all goes. */
  place: string;
}

export function showsStart({
  phase,
  session,
}: Pick<Recorder, "phase" | "session">): boolean {
  const hasPassages = (session?.passages.length ?? 0) > 0;
  return !PHASE_TRAITS[phase].isUnderway && !hasPassages;
}

const SessionKeeps = view<{ keeps: Keeps }>(
  "SessionKeeps",
  { keeps: null },
  (props) => {
    const tipId = useId();
    return () => {
      const { detail, items, place } = props.keeps;
      return (
        <div class="dt-voice-keeps">
          <ul aria-describedby={tipId} aria-label={KEEPS_NAME}>
            {items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p class="dt-voice-kept">
            {place}
            <InfoTip about="where the session is kept" id={tipId}>
              {detail}
            </InfoTip>
          </p>
        </div>
      );
    };
  }
);

interface VoiceStartProps {
  keeps: Keeps;
  note?: () => VNodeChild;
}

export const VoiceStart = view<VoiceStartProps>(
  "VoiceStart",
  { keeps: null, note: null },
  (props) => () => {
    const { keeps, note } = props;
    return (
      <div class="dt-voice-start">
        <div class="dt-voice-empty">
          <StartPicture />
          {note?.()}
          <SessionKeeps keeps={keeps} />
        </div>
      </div>
    );
  }
);
