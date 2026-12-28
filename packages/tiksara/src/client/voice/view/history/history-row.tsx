import type { VNodeChild } from "vue";

import type { VoiceSessionSummary } from "../../../../protocol";
import { view } from "../../../view/view";
import { counted } from "../counted";
import { DeleteControl } from "./delete-control";
import { dayAndTime } from "./time-ago";

function factsOf(
  entry: VoiceSessionSummary,
  now: number,
  showsPage: boolean
): string {
  const { itemCount, page, startedAt } = entry;
  return [
    showsPage ? page : null,
    itemCount > 0 ? counted(itemCount, "item") : null,
    dayAndTime(startedAt, now),
  ]
    .filter((fact) => fact !== null)
    .join(" · ");
}

interface HistoryRowProps {
  entry: VoiceSessionSummary;
  isCurrent: boolean;
  isOpening: boolean;
  now: number;
  onDelete: () => Promise<boolean>;
  onOpen: () => void;
  showsPage: boolean;
  tool?: (() => VNodeChild) | undefined;
}

export const HistoryRow = view<HistoryRowProps>(
  "HistoryRow",
  {
    entry: null,
    isCurrent: null,
    isOpening: null,
    now: null,
    onDelete: null,
    onOpen: null,
    showsPage: null,
    tool: null,
  },
  (props) => () => {
    const {
      entry,
      isCurrent,
      isOpening,
      now,
      onDelete,
      onOpen,
      showsPage,
      tool,
    } = props;
    const body = (
      <>
        <span class="dt-voice-past-label">
          {entry.label === "" ? "Nothing said" : entry.label}
        </span>
        <span class="dt-voice-past-facts">
          {factsOf(entry, now, showsPage)}
        </span>
      </>
    );
    return (
      <li aria-current={isCurrent || undefined} class="dt-voice-past">
        {isCurrent ? (
          <div class="dt-voice-past-main">{body}</div>
        ) : (
          <button
            aria-busy={isOpening}
            class="dt-voice-past-main"
            onClick={onOpen}
            type="button"
          >
            {body}
          </button>
        )}
        <DeleteControl onDelete={onDelete} />
        {tool?.()}
      </li>
    );
  }
);
