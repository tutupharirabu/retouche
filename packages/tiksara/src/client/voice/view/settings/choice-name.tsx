import type { VNodeChild } from "vue";

import { InfoTip } from "../../../shell/info-tip";
import { view } from "../../../view/view";

/** What a choice says of itself behind its info icon. */
export type About = (() => VNodeChild) | null;

export function described(text: string | null | undefined): About {
  return text === null || text === undefined ? null : () => text;
}

interface ChoiceNameProps {
  about: About;
  labelId: string;
  name: string;
  tipId: string;
}

export const ChoiceName = view<ChoiceNameProps>(
  "ChoiceName",
  { about: null, labelId: null, name: null, tipId: null },
  (props) => () => {
    const { about, labelId, name, tipId } = props;
    return (
      <span class="dt-voice-choice-head">
        <span class="dt-voice-choice-label" id={labelId}>
          {name}
        </span>
        {about !== null && (
          <InfoTip about={name} id={tipId}>
            {about()}
          </InfoTip>
        )}
      </span>
    );
  }
);
