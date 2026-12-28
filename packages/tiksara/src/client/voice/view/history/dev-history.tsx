import { view } from "../../../view/view";
import type { Voice } from "../../voice";
import { HistorySpot, type SessionShelf } from "./session-history";
import { useSessionHistory } from "./use-session-history";

const FAILED_NOTICE =
  "Tiksara couldn’t open that session. Is the dev server running?";

/** The dev route deletes the files; the recorder still holds the session they were read from. */
function closingWhatGoes(shelf: SessionShelf, voice: Voice): SessionShelf {
  return {
    ...shelf,
    remove: async (id) => {
      const isDeleted = await shelf.remove(id);
      if (isDeleted && id === voice.session?.id) {
        voice.actions.newSession();
      }
      return isDeleted;
    },
  };
}

interface DevHistoryProps {
  onOpened: () => void;
  voice: Voice;
}

export const DevHistory = view<DevHistoryProps>(
  "DevHistory",
  { onOpened: null, voice: null },
  (props) => {
    const shelf = useSessionHistory();
    return () => (
      <HistorySpot
        failedNotice={FAILED_NOTICE}
        onOpened={props.onOpened}
        shelf={closingWhatGoes(shelf.value, props.voice)}
        voice={props.voice}
      />
    );
  }
);
