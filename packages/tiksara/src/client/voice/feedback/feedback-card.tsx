import type { EditorId } from "../../../protocol";
import type { FeedbackItem } from "../../../voice/review-items";
import { focusedElementAround } from "../../shell/focused-element";
import { CloseIcon, UndoIcon } from "../../shell/icons";
import { attached } from "../../view/attached";
import { view } from "../../view/view";
import { EditTurnView, liveTurn } from "../edits/edit-turn";
import { type FollowCard, FollowStatus } from "../follow/follow-status";
import { landFromDraft } from "../view/run/card-landing";
import type { Voice } from "../voice";
import { CardFoot } from "./card-foot";
import type { Copier } from "./copy/use-copier";
import { FeedbackFigure } from "./figure/feedback-figure";

export const DISMISS_NAME = "Dismiss";
export const UNDO_NAME = "Ask the agent to undo";

const ITEM_TOOLS = {
  dismiss: { icon: () => <CloseIcon />, label: DISMISS_NAME },
  undo: { icon: () => <UndoIcon />, label: UNDO_NAME },
} as const;

interface CardProps {
  copier: Copier;
  editor: EditorId | null;
  /** Runs once the card is on the page. */
  onShown?: ((card: HTMLElement) => void) | undefined;
  followCard: FollowCard | undefined;
  isUndoAsked: boolean;
  item: FeedbackItem;
  number: number;
  onDismiss: () => void;
  showsPage: boolean;
  voice: Voice;
}

// Asking for an undo removes the button that asked, so the card's first tool takes its focus.
function passFocus(button: HTMLElement): void {
  if (focusedElementAround(button) === button) {
    button.parentElement?.querySelector("button")?.focus();
  }
}

const ItemTool = view<
  Pick<CardProps, "followCard" | "isUndoAsked" | "item" | "onDismiss" | "voice">
>(
  "ItemTool",
  {
    followCard: null,
    isUndoAsked: null,
    item: null,
    onDismiss: null,
    voice: null,
  },
  (props) => () => {
    const { followCard, isUndoAsked, item, onDismiss, voice } = props;
    if (isUndoAsked) {
      return null;
    }
    const tool = followCard?.state === "applied" ? "undo" : "dismiss";
    const { icon, label } = ITEM_TOOLS[tool];
    return (
      <button
        aria-label={label}
        class="icon-btn"
        onClick={({ currentTarget }) => {
          if (!(currentTarget instanceof HTMLElement)) {
            return;
          }
          if (tool === "dismiss") {
            onDismiss();
          } else {
            voice.actions.undo(item.id);
            passFocus(currentTarget);
          }
        }}
        title={label}
        type="button"
      >
        {icon()}
      </button>
    );
  }
);

const CardStatus = view<
  Pick<CardProps, "followCard" | "isUndoAsked" | "item" | "voice">
>(
  "CardStatus",
  { followCard: null, isUndoAsked: null, item: null, voice: null },
  (props) => () => {
    const { followCard, isUndoAsked, item, voice } = props;
    const { edits } = voice;
    const edit = liveTurn(edits, (card) => card === item.id);
    return edit === null ? (
      <FollowStatus card={followCard} isUndoAsked={isUndoAsked} />
    ) : (
      <EditTurnView edits={edits} run={edit.run} turn={edit.turn} />
    );
  }
);

const CardBubble = view<
  Pick<CardProps, "followCard" | "isUndoAsked" | "item" | "voice">
>(
  "CardBubble",
  { followCard: null, isUndoAsked: null, item: null, voice: null },
  (props) => () => (
    <div class="dt-voice-bubble">
      <h3 class="dt-card-title" {...attached(landFromDraft)}>
        {props.item.title}
      </h3>
      <CardStatus {...props} />
      {props.item.detail !== "" && <p>{props.item.detail}</p>}
    </div>
  )
);

export const FeedbackCard = view<CardProps>(
  "FeedbackCard",
  {
    copier: null,
    editor: null,
    onShown: null,
    followCard: null,
    isUndoAsked: null,
    item: null,
    number: null,
    onDismiss: null,
    showsPage: null,
    voice: null,
  },
  (props) => () => {
    const {
      copier,
      editor,
      followCard,
      isUndoAsked,
      item,
      number,
      showsPage,
      voice,
    } = props;
    const shared = { followCard, isUndoAsked, item, voice };
    return (
      <article
        class="dt-voice-card"
        data-kind="feedback"
        {...attached((card) => {
          props.onShown?.(card);
        })}
      >
        {item.moment && (
          <FeedbackFigure
            editor={editor}
            moment={item.moment}
            seed={item.id}
            voice={voice}
          />
        )}
        <CardBubble {...shared} />
        <CardFoot
          copier={copier}
          item={item}
          number={number}
          showsPage={showsPage}
          tool={() => <ItemTool {...shared} onDismiss={props.onDismiss} />}
        />
      </article>
    );
  }
);
