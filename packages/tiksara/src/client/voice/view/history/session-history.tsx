import {
  computed,
  type ComputedRef,
  type Ref,
  shallowRef,
  type VNodeChild,
} from "vue";

import type { VoiceSession, VoiceSessionSummary } from "../../../../protocol";
import { AlertIcon } from "../../../shell/icons";
import { view } from "../../../view/view";
import type { Recorder } from "../../voice";
import { SESSIONS_NAME } from "../spots/voice-head";
import { HistoryRow } from "./history-row";
import { useNow } from "./time-ago";

export const SAVED_SESSIONS_NAME = "Saved sessions";
export const TRY_AGAIN_NAME = "Try again";

const MISSING_NOTICE = "That session is gone, so it was taken off the list.";

export type HistoryState =
  | { kind: "failed" }
  | { kind: "loading" }
  | { kind: "ready"; sessions: readonly VoiceSessionSummary[] };

/** Where the saved sessions are read from. */
export interface SessionShelf {
  reload: () => Promise<void> | void;
  /** Tells whether it went. */
  remove: (id: string) => Promise<boolean>;
  state: HistoryState;
}

/** The tool a row has beside its delete. */
type RowTool = (entry: VoiceSessionSummary) => VNodeChild;

interface HistoryFailedProps {
  onRetry: () => void;
}

const HistoryFailed = view<HistoryFailedProps>(
  "HistoryFailed",
  { onRetry: null },
  (props) => () => (
    <p class="dt-voice-reason" role="alert">
      <AlertIcon />
      <span>Tiksara couldn’t read your saved sessions.</span>
      <button class="dt-voice-link" onClick={props.onRetry} type="button">
        {TRY_AGAIN_NAME}
      </button>
    </p>
  )
);

interface HistoryPlace {
  notice: string | null;
  open: (id: string) => Promise<void>;
  // The session on its way, which takes a moment on a remote dev server.
  opening: string | null;
  remove: (id: string) => Promise<boolean>;
  retry: () => void;
  state: HistoryState;
}

interface HistoryListProps {
  current: VoiceSession | null;
  place: HistoryPlace;
  renderTool?: RowTool | undefined;
}

const HistoryList = view<HistoryListProps>(
  "HistoryList",
  { current: null, place: null, renderTool: null },
  (props) => {
    const now = useNow();
    return () => {
      const { current, place, renderTool } = props;
      const { state } = place;
      if (state.kind === "loading") {
        return <p class="dt-voice-note">Loading sessions…</p>;
      }
      if (state.kind === "failed") {
        return <HistoryFailed onRetry={place.retry} />;
      }
      if (state.sessions.length === 0) {
        return <p class="dt-voice-note">No saved sessions yet.</p>;
      }
      const showsPage =
        new Set(state.sessions.map(({ page }) => page)).size > 1;
      return (
        <ul aria-label={SAVED_SESSIONS_NAME} class="dt-voice-past-list">
          {state.sessions.map((entry) => {
            const tool =
              renderTool === undefined ? undefined : () => renderTool(entry);
            return (
              <HistoryRow
                entry={entry}
                isCurrent={entry.id === current?.id}
                isOpening={entry.id === place.opening}
                key={entry.id}
                now={now.value}
                onDelete={async () => await place.remove(entry.id)}
                onOpen={() => {
                  void place.open(entry.id);
                }}
                showsPage={showsPage}
                tool={tool}
              />
            );
          })}
        </ul>
      );
    };
  }
);

interface HistoryPlaceOptions {
  failedNotice: () => string;
  onOpened: () => void;
  shelf: () => SessionShelf;
  spot: Readonly<Ref<HTMLElement | null>>;
  voice: () => Recorder;
}

function useHistoryPlace(
  options: HistoryPlaceOptions
): ComputedRef<HistoryPlace> {
  const { spot } = options;
  const notice = shallowRef<string | null>(null);
  const opening = shallowRef<string | null>(null);
  const open = async (id: string) => {
    // Two at once would leave the slower one shown, not the one asked for last.
    if (opening.value !== null) {
      return;
    }
    notice.value = null;
    opening.value = id;
    const outcome = await options.voice().actions.openSession(id);
    opening.value = null;
    if (outcome === "found") {
      options.onOpened();
      return;
    }
    notice.value =
      outcome === "missing" ? MISSING_NOTICE : options.failedNotice();
    // Reading the list again only helps when the session is gone; with the dev
    // server down it would swap the list for a second error about the same cause.
    if (outcome === "missing") {
      await options.shelf().reload();
      spot.value?.focus();
    }
  };
  const remove = async (id: string) => {
    const isDeleted = await options.shelf().remove(id);
    if (isDeleted) {
      spot.value?.focus();
    }
    return isDeleted;
  };
  const retry = () => {
    spot.value?.focus();
    void options.shelf().reload();
  };
  return computed<HistoryPlace>(() => ({
    notice: notice.value,
    open,
    opening: opening.value,
    remove,
    retry,
    state: options.shelf().state,
  }));
}

interface HistorySpotProps {
  /** What to say when a session can't be opened. */
  failedNotice: string;
  onOpened: () => void;
  renderTool?: RowTool | undefined;
  shelf: SessionShelf;
  voice: Recorder;
}

export const HistorySpot = view<HistorySpotProps>(
  "HistorySpot",
  {
    failedNotice: null,
    onOpened: null,
    renderTool: null,
    shelf: null,
    voice: null,
  },
  (props) => {
    const spot = shallowRef<HTMLElement | null>(null);
    const place = useHistoryPlace({
      failedNotice: () => props.failedNotice,
      onOpened: () => {
        props.onOpened();
      },
      shelf: () => props.shelf,
      spot,
      voice: () => props.voice,
    });
    return () => {
      const { session } = props.voice;
      const current =
        session !== null && session.passages.length > 0 ? session : null;
      const placeValue = place.value;
      return (
        <section
          aria-label={SESSIONS_NAME}
          class="dt-voice-history"
          ref={spot}
          tabindex={-1}
        >
          <HistoryList
            current={current}
            place={placeValue}
            renderTool={props.renderTool}
          />
          {placeValue.notice !== null && (
            <p class="dt-voice-note" role="status">
              {placeValue.notice}
            </p>
          )}
        </section>
      );
    };
  }
);
