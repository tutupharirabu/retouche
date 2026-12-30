import { shallowRef } from "vue";

import { ElementOutline } from "../dots/element-outline";
import type { Dock } from "../surface/use-dock";
import { view } from "../view/view";
import { matchesHotkey } from "./aim/keyboard";
import { COMPONENT_NAMING } from "./element/located-sites";
import { locate } from "./notes/element-context";
import { NoteCard } from "./notes/note-card";
import { NoteMarkers } from "./notes/note-markers";
import { NotesTray } from "./notes/notes-tray";
import { TrayDock } from "./notes/tray";
import { PickLayer, type Picking } from "./pick-layer";
import type { Picker } from "./use-picker";

function copiesOnKey(
  { copyElement, notes, saveAndCopyAll }: Picker,
  event: KeyboardEvent,
  aimed: Element | null
): boolean {
  if (matchesHotkey(event, "mod+enter") && notes.list.length > 0) {
    saveAndCopyAll();
    return true;
  }
  if (aimed && matchesHotkey(event, "mod+c")) {
    copyElement(aimed, "");
    return true;
  }
  return false;
}

function pickingOf(picker: Picker): Picking {
  const { components, inspect, notes, pick } = picker;
  return {
    handleKey: (event, aimed) => copiesOnKey(picker, event, aimed),
    inspect,
    naming: COMPONENT_NAMING,
    noted: notes.card?.element ?? null,
    onRest: (element) => {
      locate(element, components);
    },
    pick,
    pickNothing: () => {
      notes.commit();
    },
  };
}

interface NotesOnPageProps {
  picker: Picker;
}

/** What the notes draw over the page: their markers, and an outline around what the open one is about. */
const NotesOnPage = view<NotesOnPageProps>(
  "NotesOnPage",
  { picker: null },
  (props) => {
    const pageRef = shallowRef<HTMLDivElement | null>(null);

    return () => {
      const { isPicking, notes } = props.picker;
      const { card, list, open } = notes;
      const noted = card?.element ?? null;
      return (
        <div class="dt-notes-page" ref={pageRef}>
          {list.length > 0 && (
            <NoteMarkers
              isPicking={isPicking}
              layerRef={pageRef}
              list={list}
              noted={noted}
              onOpen={({ element, id }) => {
                open({ element, noteId: id });
              }}
              openId={card?.noteId ?? null}
            />
          )}
          <ElementOutline
            kind="picked"
            layerRef={pageRef}
            node={noted}
            tone="note"
          />
        </div>
      );
    };
  }
);

interface PickerOverlayProps {
  dock: Dock;
  isPanelOpen: boolean;
  picker: Picker;
}

export const PickerOverlay = view<PickerOverlayProps>(
  "PickerOverlay",
  { dock: null, isPanelOpen: null, picker: null },
  (props) => {
    const cardRef = shallowRef<HTMLDivElement | null>(null);

    return () => {
      const { dock, isPanelOpen, picker } = props;
      const { card } = picker.notes;
      return (
        <>
          {picker.isPicking && <PickLayer picking={pickingOf(picker)} />}
          <NotesOnPage picker={picker} />
          <div class="dt-card-page" ref={cardRef}>
            {card && (
              <NoteCard
                card={card}
                key={card.opening}
                layerRef={cardRef}
                picker={picker}
              />
            )}
          </div>
          <TrayDock dock={dock} isPanelOpen={isPanelOpen}>
            <NotesTray picker={picker} />
          </TrayDock>
        </>
      );
    };
  }
);
