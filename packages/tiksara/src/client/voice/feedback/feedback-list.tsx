import {
  computed,
  type ComputedRef,
  shallowRef,
  type VNode,
  type VNodeChild,
} from "vue";

import type { EditorId, VoiceSession } from "../../../protocol";
import {
  conversationItems,
  type ReviewItem,
} from "../../../voice/review-items";
import { pendingPassages } from "../../../voice/session-items";
import { presence } from "../../motion/presence";
import { claimLostFocus } from "../../shell/focused-element";
import { useUndoWindow } from "../../shell/undo/use-undo-window";
import { attached } from "../../view/attached";
import { view } from "../../view/view";
import { StrayEdit } from "../edits/edit-turn";
import { CONVERSATION_NAME } from "../view/session-frame";
import type { FollowView, Voice } from "../voice";
import type { Copier } from "./copy/use-copier";
import { FeedbackCard } from "./feedback-card";
import { PassageCard } from "./passage/passage-card";

export const DISMISSED_TEXT = "Dismissed";
export const UNDO_DISMISS_NAME = "Undo";

interface ConversationProps {
  copier: Copier;
  editor: EditorId | null;
  follow: FollowView;
  tail?: (() => VNodeChild) | undefined;
  voice: Voice;
  // The line of the run that wrote the feedback, set where its reading stopped.
  written?: (() => VNodeChild) | undefined;
}

// What the running analysis reads, and where the last one stopped: before the first passage no run has read.
function reading(voice: Voice, items: ReviewItem[]) {
  const { analysis, session } = voice;
  const unread = new Set(
    session ? pendingPassages(session).map(({ id }) => id) : []
  );
  const end = items.findIndex(({ id }) => unread.has(id));
  return {
    beingRead: analysis.kind === "running" ? unread : new Set<string>(),
    end: end === -1 ? items.length : end,
  };
}

function withWrittenRow(
  rows: VNode[],
  at: number,
  written: (() => VNodeChild) | undefined
): VNode[] {
  return written === undefined
    ? rows
    : rows.toSpliced(
        at,
        0,
        <li key="written" {...attached(presence)}>
          {written()}
        </li>
      );
}

// Cards dismissed here keep their place, as a row that can bring them back.
function withRecent(
  session: VoiceSession,
  recent: ReadonlySet<string>
): VoiceSession {
  const kept = session.dismissed.filter(({ id }) => recent.has(id));
  return kept.length === 0
    ? session
    : { ...session, feedback: [...session.feedback, ...kept] };
}

interface Dismissals {
  dismiss: (id: string) => void;
  forget: (id: string) => void;
  restore: (id: string) => void;
  restored: string | null;
  session: VoiceSession | null;
}

function useDismissals(voice: () => Voice): ComputedRef<Dismissals> {
  const recent = shallowRef<ReadonlySet<string>>(new Set());
  const restored = shallowRef<string | null>(null);
  const forget = (id: string) => {
    recent.value = new Set([...recent.value].filter((each) => each !== id));
  };
  const dismiss = (id: string) => {
    recent.value = new Set([...recent.value, id]);
    voice().actions.dismiss(id);
  };
  const restore = (id: string) => {
    forget(id);
    restored.value = id;
    voice().actions.restore(id);
  };
  return computed(() => {
    const session = voice().session;
    return {
      dismiss,
      forget,
      restore,
      restored: restored.value,
      session: session && withRecent(session, recent.value),
    };
  });
}

const DismissedRow = view<{ dismissals: Dismissals; id: string }>(
  "DismissedRow",
  { dismissals: null, id: null },
  (props) => {
    const undoWindow = useUndoWindow(
      () => props.id,
      () => {
        props.dismissals.forget(props.id);
      }
    );
    return () => (
      <li
        class="dt-voice-dismissed"
        {...attached(presence)}
        {...undoWindow.value}
      >
        <span role="status">{DISMISSED_TEXT}</span>
        <button
          class="dt-copy dt-voice-copy"
          onClick={() => {
            props.dismissals.restore(props.id);
          }}
          // The Dismiss button it replaces took focus with it.
          {...attached(claimLostFocus)}
          type="button"
        >
          <span>{UNDO_DISMISS_NAME}</span>
        </button>
      </li>
    );
  }
);

interface ItemCardProps {
  copier: Copier;
  dismissals: Dismissals;
  editor: EditorId | null;
  follow: FollowView;
  isUnderstanding: boolean;
  item: ReviewItem;
  number: number;
  showsPage: boolean;
  voice: Voice;
}

function claimToolFocus(card: HTMLElement): void {
  const tool = card.querySelector(".dt-voice-card-tools button");
  claimLostFocus(tool instanceof HTMLElement ? tool : null);
}

const ItemCard = view<ItemCardProps>(
  "ItemCard",
  {
    copier: null,
    dismissals: null,
    editor: null,
    follow: null,
    isUnderstanding: null,
    item: null,
    number: null,
    showsPage: null,
    voice: null,
  },
  (props) => () => {
    const {
      copier,
      dismissals,
      editor,
      follow,
      isUnderstanding,
      item,
      number,
      showsPage,
      voice,
    } = props;
    return item.kind === "passage" ? (
      <PassageCard
        copier={copier}
        editor={editor}
        isUnderstanding={isUnderstanding}
        item={item}
        number={number}
        shots={voice}
        showsPage={showsPage}
      />
    ) : (
      <FeedbackCard
        copier={copier}
        editor={editor}
        onShown={item.id === dismissals.restored ? claimToolFocus : undefined}
        followCard={follow.cards[item.id]}
        isUndoAsked={voice.session?.undoAsked.includes(item.id) === true}
        item={item}
        number={number}
        onDismiss={() => {
          dismissals.dismiss(item.id);
        }}
        showsPage={showsPage}
        voice={voice}
      />
    );
  }
);

export const Conversation = view<ConversationProps>(
  "Conversation",
  {
    copier: null,
    editor: null,
    follow: null,
    tail: null,
    voice: null,
    written: null,
  },
  (props) => {
    const dismissalsRef = useDismissals(() => props.voice);
    return () => {
      const { copier, editor, follow, tail, voice, written } = props;
      const dismissals = dismissalsRef.value;
      const { session } = dismissals;
      const dismissed = new Set(session?.dismissed.map(({ id }) => id));
      const items = session ? conversationItems(session) : [];
      const cards = items.filter(({ id }) => !dismissed.has(id));
      const showsPage = new Set(items.map(({ page }) => page)).size > 1;
      const { beingRead, end } = reading(voice, items);
      const rows = items.map((item) =>
        dismissed.has(item.id) ? (
          <DismissedRow
            dismissals={dismissals}
            id={item.id}
            key={`${item.id}-dismissed`}
          />
        ) : (
          <li key={item.id} {...attached(presence)}>
            <ItemCard
              copier={copier}
              dismissals={dismissals}
              editor={editor}
              follow={follow}
              isUnderstanding={beingRead.has(item.id)}
              item={item}
              number={cards.indexOf(item) + 1}
              showsPage={showsPage}
              voice={voice}
            />
          </li>
        )
      );
      return (
        <ol aria-label={CONVERSATION_NAME} class="dt-voice-list">
          {withWrittenRow(rows, end, written)}
          <StrayEdit cards={cards} edits={voice.edits} />
          {tail && (
            <li key="tail" {...attached(presence)}>
              {tail()}
            </li>
          )}
        </ol>
      );
    };
  }
);
