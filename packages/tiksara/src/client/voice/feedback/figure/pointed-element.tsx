import { elementLabel, type VoiceMoment } from "../../../../protocol";
import { elementTag } from "../../../panel/element-names";
import { view } from "../../../view/view";
import { type ShotSize, thumbCrop } from "./figure-geometry";

interface PointedElementProps {
  moment: VoiceMoment;
  shot: ShotSize | undefined;
  url: string | undefined;
}

// Cropped from the shot the recorder already took, so a thumbnail costs no capture and no copied DOM.
const Thumb = view<PointedElementProps>(
  "Thumb",
  { moment: null, shot: null, url: null },
  (props) => () => {
    const { moment, shot, url } = props;
    if (!shot || url === undefined) {
      return <span aria-hidden="true" class="dt-voice-thumb" />;
    }
    const crop = thumbCrop(moment, shot);
    return (
      <span aria-hidden="true" class="dt-voice-thumb" data-shot="true">
        <img alt="" draggable={false} src={url} style={crop.image} />
        <svg style={crop.image} viewBox={`0 0 ${shot.width} ${shot.height}`}>
          <path class="dt-voice-thumb-mark" d={crop.mark} />
        </svg>
      </span>
    );
  }
);

export const PointedElement = view<PointedElementProps>(
  "PointedElement",
  { moment: null, shot: null, url: null },
  (props) => () => {
    const { moment, shot, url } = props;
    const { element } = moment;
    const label = elementLabel(element);
    return (
      <>
        <Thumb moment={moment} shot={shot} url={url} />
        <span class="dt-voice-attachment-name">
          <strong>{elementTag(element.component, element.tag)}</strong>
          {label !== "" && <span>{label}</span>}
        </span>
      </>
    );
  }
);
