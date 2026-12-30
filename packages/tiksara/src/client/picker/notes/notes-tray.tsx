import { nextTick, shallowRef } from "vue";

import { presence } from "../../motion/presence";
import { claimLostFocus } from "../../shell/focused-element";
import { CheckIcon, CopyIcon, TrashIcon } from "../../shell/icons";
import { useUndoWindow } from "../../shell/undo/use-undo-window";
import { afterRender } from "../../view/after-render";
import { attached } from "../../view/attached";
import { view } from "../../view/view";
import { isApplePlatform } from "../aim/keyboard";
import type { Picker } from "../use-picker";
import { AimHint, NoteCount } from "./tray";
import type { Notes } from "./use-notes";

const TrayStatus = view<{ picker: Picker }>(
  "TrayStatus",
  { picker: null },
  (props) => () => {
    const { feedback, notes } = props.picker;
    const count = notes.list.length;
    if (feedback?.kind === "failed") {
      return <span class="dt-tray-error">Copy failed</span>;
    }
    if (feedback !== null && feedback.subject !== null) {
      return (
        <span class="dt-tray-done" key={feedback.id}>
          <CheckIcon />
          Copied <strong>{feedback.subject}</strong>
        </span>
      );
    }
    if (notes.removed !== null) {
      const removed = notes.removed.length;
      return (
        <span class="dt-tray-count" key="removed">
          {removed === 1 ? "Note deleted" : `${removed} notes deleted`}
        </span>
      );
    }
    if (count > 0) {
      return <NoteCount count={count} />;
    }
    return (
      <AimHint>
        <kbd>{isApplePlatform() ? "⌘C" : "Ctrl C"}</kbd> copy{" "}
      </AimHint>
    );
  }
);

const UndoButton = view<{ notes: Notes }>(
  "UndoButton",
  { notes: null },
  (props) => {
    const buttonRef = shallowRef<HTMLButtonElement | null>(null);

    afterRender(
      () => [],
      () => {
        // The trash it replaces took focus with it.
        claimLostFocus(buttonRef.value);
      }
    );

    // Undo leaves with its press: the tray's next button takes the focus it held.
    const undo = () => {
      const tray = buttonRef.value?.parentElement;
      props.notes.restore();
      void nextTick(() => {
        claimLostFocus(tray?.querySelector("button"));
      });
    };

    return () => (
      <button class="dt-copy" onClick={undo} ref={buttonRef} type="button">
        <span>Undo</span>
      </button>
    );
  }
);

const TrayActions = view<{ picker: Picker }>(
  "TrayActions",
  { picker: null },
  (props) => () => {
    const { picker } = props;
    const { feedback, notes } = picker;
    const isCopied = feedback?.kind === "copied" && feedback.subject === null;
    return (
      <>
        {notes.removed !== null && <UndoButton notes={notes} />}
        {notes.list.length > 0 && (
          <>
            <button class="dt-copy" onClick={picker.copyAll} type="button">
              <span aria-hidden={isCopied}>
                <CopyIcon />
                Copy all
              </span>
              <span aria-hidden={!isCopied}>
                <CheckIcon />
                Copied
              </span>
            </button>
            <button
              aria-label="Clear notes"
              class="icon-btn dt-tray-clear"
              onClick={notes.clear}
              title="Clear notes"
              type="button"
            >
              <TrashIcon />
            </button>
          </>
        )}
      </>
    );
  }
);

interface TraySectionProps {
  hasActions: boolean;
  picker: Picker;
}

const TraySection = view<TraySectionProps>(
  "TraySection",
  { hasActions: null, picker: null },
  (props) => {
    const undoWindow = useUndoWindow(
      () => props.picker.notes.removed,
      () => {
        props.picker.notes.forgetRemoved();
      }
    );
    return () => (
      <section
        aria-label="Notes"
        class="dt-tray glass"
        {...attached(presence)}
        {...undoWindow.value}
      >
        <span aria-live="polite" class="dt-tray-status">
          <TrayStatus picker={props.picker} />
        </span>
        {props.hasActions && <TrayActions picker={props.picker} />}
      </section>
    );
  }
);

export const NotesTray = view<{ picker: Picker }>(
  "NotesTray",
  { picker: null },
  (props) => () => {
    const { feedback, notes } = props.picker;
    const hasActions = notes.list.length > 0 || notes.removed !== null;
    const announces = feedback?.kind === "failed" || Boolean(feedback?.subject);
    if (!(props.picker.isPicking || hasActions || announces)) {
      return null;
    }
    return <TraySection hasActions={hasActions} picker={props.picker} />;
  }
);
