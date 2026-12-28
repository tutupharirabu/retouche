import { elementTag } from "../../../panel/element-names";
import { useElementName } from "../../../picker/element/element-naming";
import { view } from "../../../view/view";
import type { Recorder } from "../../voice";
import { useLive } from "./live-values";

export const PointedChip = view<Pick<Recorder, "feed" | "naming">>(
  "PointedChip",
  { feed: null, naming: null },
  (props) => {
    const pointed = useLive(
      () => props.feed,
      (live) => live.pointed
    );
    const component = useElementName(props.naming, () => pointed.value);
    return () => {
      const element = pointed.value;
      if (!element) {
        return (
          <span class="dt-voice-pointing" data-idle="true">
            Point at what you mean
          </span>
        );
      }
      const tag = elementTag(component.value, element.localName);
      return (
        <span class="dt-voice-pointing">
          Pointing at <code key={tag}>{tag}</code>
        </span>
      );
    };
  }
);
