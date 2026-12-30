import type { Ref } from "vue";

import { elementTag } from "../../panel/element-names";
import { ArrowUpIcon, CopyIcon, TrashIcon } from "../../shell/icons";
import { startsInWidget } from "../../shell/widget-events";
import { afterRender } from "../../view/after-render";
import { view } from "../../view/view";
import { isApplePlatform, isSubmitEnter, matchesHotkey } from "../aim/keyboard";
import { ElementCode } from "../element/element-code";
import { useComponentName } from "../element/located-sites";
import type { Picker } from "../use-picker";
import { NoteForm } from "./note-form";
import type { OpenCard } from "./use-notes";

interface CardProps {
  card: OpenCard;
  layerRef: Readonly<Ref<HTMLElement | null>>;
  picker: Picker;
}

function useSaveOnPressOutside(picker: () => Picker): void {
  const saveOutside = (event: PointerEvent) => {
    if (!startsInWidget(event)) {
      picker().notes.commit();
    }
  };
  afterRender(
    () => [picker().isPicking] as const,
    ([isPicking]) => {
      if (isPicking) {
        return;
      }
      window.addEventListener("pointerdown", saveOutside, true);
      return () => {
        window.removeEventListener("pointerdown", saveOutside, true);
      };
    }
  );
}

function submit({ card, picker }: CardProps): void {
  const { notes } = picker;
  if (notes.draft.trim() !== "" || card.noteId !== null) {
    notes.commit();
  } else {
    picker.copyElement(card.element, "");
  }
}

function onFieldKey(event: KeyboardEvent, props: CardProps): void {
  const field = event.currentTarget;
  if (!(field instanceof HTMLTextAreaElement)) {
    return;
  }
  const { picker } = props;
  if (event.isComposing) {
    return;
  }
  if (event.key === "Escape") {
    picker.notes.close();
  } else if (matchesHotkey(event, "mod+enter")) {
    picker.saveAndCopyAll();
  } else if (
    matchesHotkey(event, "mod+c") &&
    field.selectionStart === field.selectionEnd
  ) {
    picker.copyElement(props.card.element, picker.notes.draft);
  } else if (isSubmitEnter(event)) {
    submit(props);
  } else {
    return;
  }
  event.preventDefault();
}

interface CardHintProps {
  hasText: boolean;
  isEditing: boolean;
}

const CardHint = view<CardHintProps>(
  "CardHint",
  { hasText: null, isEditing: null },
  (props) => () => {
    const mod = isApplePlatform() ? "⌘" : "Ctrl ";
    if (props.isEditing) {
      return (
        <span class="dt-note-hint">
          <kbd>↵</kbd> {props.hasText ? "save" : "remove"}
        </span>
      );
    }
    return props.hasText ? (
      <span class="dt-note-hint">
        <kbd>↵</kbd> add <kbd>{mod}↵</kbd> copy all
      </span>
    ) : (
      <span class="dt-note-hint">
        <kbd>↵</kbd> copy element
      </span>
    );
  }
);

interface CardActionsProps {
  card: OpenCard;
  picker: Picker;
}

const CardActions = view<CardActionsProps>(
  "CardActions",
  { card: null, picker: null },
  (props) => () => {
    const { card, picker } = props;
    const { element, noteId } = card;
    const hasText = Boolean(picker.notes.draft.trim());
    const mod = isApplePlatform() ? "⌘" : "Ctrl+";
    return (
      <div class="dt-note-foot">
        <CardHint hasText={hasText} isEditing={noteId !== null} />
        <button
          aria-label="Copy this element"
          class="icon-btn"
          onClick={() => {
            picker.copyElement(element, picker.notes.draft);
          }}
          title={`Copy this element and its note (${mod}C)`}
          type="button"
        >
          <CopyIcon />
        </button>
        {noteId !== null && (
          <button
            aria-label="Delete note"
            class="icon-btn"
            onClick={() => {
              picker.notes.remove(noteId);
            }}
            title="Delete note"
            type="button"
          >
            <TrashIcon />
          </button>
        )}
        <button
          aria-label={noteId === null ? "Add note" : "Save note"}
          class="icon-btn dt-note-add"
          disabled={!hasText}
          title={noteId === null ? "Add note (↵)" : "Save note (↵)"}
          type="submit"
        >
          <ArrowUpIcon />
        </button>
      </div>
    );
  }
);

export const NoteCard = view<CardProps>(
  "NoteCard",
  { card: null, layerRef: null, picker: null },
  (props) => {
    useSaveOnPressOutside(() => props.picker);
    const component = useComponentName(() => props.card.element);
    return () => {
      const { card, layerRef, picker } = props;
      const subject = elementTag(component.value, card.element.localName);
      return (
        <NoteForm
          actions={() => (
            <CardActions card={props.card} picker={props.picker} />
          )}
          draft={picker.notes.draft}
          element={card.element}
          layerRef={layerRef}
          onDraft={picker.notes.setDraft}
          onKey={(event) => {
            onFieldKey(event, props);
          }}
          onSubmit={() => {
            submit(props);
          }}
          placeholder={card.noteId === null ? "Add a note…" : "Edit the note…"}
          subject={subject}
        >
          <ElementCode
            components={picker.components}
            element={card.element}
            onInspect={() => {
              picker.inspect(card.element);
            }}
            subject={subject}
          />
        </NoteForm>
      );
    };
  }
);
