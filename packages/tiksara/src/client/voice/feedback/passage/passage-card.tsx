import type { EditorId } from "../../../../protocol";
import type { PassageItem } from "../../../../voice/review-items";
import { attached } from "../../../view/attached";
import { view } from "../../../view/view";
import { landFromCaption } from "../../view/run/card-landing";
import { CardFoot } from "../card-foot";
import type { Copier } from "../copy/use-copier";
import type { ShotSource } from "../figure/use-shot";
import { PointedAttachments } from "./pointed-attachments";

interface PassageCardProps {
  copier: Copier;
  editor: EditorId | null;
  isUnderstanding: boolean;
  item: PassageItem;
  number: number;
  shots: ShotSource;
  showsPage: boolean;
}

/** What was said, under what it pointed at. */
export const PassageCard = view<PassageCardProps>(
  "PassageCard",
  {
    copier: null,
    editor: null,
    isUnderstanding: null,
    item: null,
    number: null,
    shots: null,
    showsPage: null,
  },
  (props) => () => {
    const { copier, editor, isUnderstanding, item, number, shots, showsPage } =
      props;
    return (
      <article
        class="dt-voice-card"
        data-kind="passage"
        data-understanding={isUnderstanding}
      >
        <PointedAttachments
          editor={editor}
          moments={item.pointed}
          shots={shots}
        />
        <div class="dt-voice-bubble">
          <h3 class="dt-card-title" {...attached(landFromCaption)}>
            <q class={isUnderstanding ? "dt-voice-shimmer" : undefined}>
              {item.quote}
            </q>
          </h3>
        </div>
        <CardFoot
          copier={copier}
          item={item}
          number={number}
          showsPage={showsPage}
          tool={() => null}
        />
      </article>
    );
  }
);
