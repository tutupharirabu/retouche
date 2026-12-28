import type { VNodeChild } from "vue";

import { clock } from "../../../clock";
import type { ReviewItem } from "../../../voice/review-items";
import { itemMarkdown } from "../../../voice/voice-markdown";
import { view } from "../../view/view";
import { COPY_NAME, CopyButton } from "./copy/copy-button";
import type { Copier } from "./copy/use-copier";

interface CardFootProps {
  copier: Copier;
  item: ReviewItem;
  number: number;
  showsPage: boolean;
  tool: () => VNodeChild;
}

/** When and where it was said, with its tools. */
export const CardFoot = view<CardFootProps>(
  "CardFoot",
  { copier: null, item: null, number: null, showsPage: null, tool: null },
  (props) => () => {
    const { copier, item, number, showsPage } = props;
    return (
      <footer>
        <p class="dt-voice-meta">
          <time>{clock(item.saidAtMs)}</time>
          {showsPage && <span>{item.page}</span>}
        </p>
        <div class="dt-voice-card-tools">
          <CopyButton
            copier={copier}
            label={COPY_NAME}
            request={{
              format: ([copied]) =>
                copied ? itemMarkdown(copied, number) : "",
              items: [item],
              key: item.id,
            }}
            variant="icon"
          />
          {props.tool()}
        </div>
      </footer>
    );
  }
);
