import type { FollowState, VoiceFollow } from "../../../voice/follow-cards";
import { view } from "../../view/view";

export type FollowCard = VoiceFollow["cards"][string];

type CardFollow = FollowState | "undo-asked" | "undoing";

export const UNDO_ASKED_NAME = "Undo asked";

const FOLLOW_NAMES: Record<CardFollow, string> = {
  applied: "Applied",
  reverted: "Reverted",
  skipped: "Skipped",
  "undo-asked": UNDO_ASKED_NAME,
  undoing: "Agent undoing it",
  working: "Agent working on it",
};

const IS_HANDLED: Record<FollowState, boolean> = {
  applied: true,
  reverted: true,
  skipped: false,
  working: false,
};

function cardFollow(
  card: FollowCard | undefined,
  isUndoAsked: boolean
): CardFollow | null {
  if (!isUndoAsked) {
    return card?.state ?? null;
  }
  if (card?.state === "working") {
    return "undoing";
  }
  return card === undefined || card.state === "applied"
    ? "undo-asked"
    : card.state;
}

export function isHandled(
  card: FollowCard | undefined,
  isUndoAsked: boolean
): boolean {
  return isUndoAsked || (card !== undefined && IS_HANDLED[card.state]);
}

interface FollowStatusProps {
  card: FollowCard | undefined;
  isUndoAsked: boolean;
}

export const FollowStatus = view<FollowStatusProps>(
  "FollowStatus",
  { card: null, isUndoAsked: null },
  (props) => () => {
    const { card, isUndoAsked } = props;
    const state = cardFollow(card, isUndoAsked);
    if (state === null) {
      return null;
    }
    const note =
      state === card?.state && state !== "working" ? card.note : null;
    return (
      <p class="dt-voice-follow-state" data-state={state}>
        <span>{FOLLOW_NAMES[state]}</span>
        {note !== null && <span class="dt-voice-follow-note">{note}</span>}
      </p>
    );
  }
);
