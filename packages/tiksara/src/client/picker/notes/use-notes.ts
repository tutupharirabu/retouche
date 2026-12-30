import { computed, type ComputedRef, type ShallowRef, shallowRef } from "vue";

import type { OverrideInstance } from "../../overrides/scan-overrides";
import { contextOf, type ElementContext, locate } from "./element-context";

export interface Note {
  context: ElementContext;
  element: Element;
  id: number;
  text: string;
}

export interface NoteCardTarget {
  element: Element;
  noteId: number | null;
}

export interface OpenCard extends NoteCardTarget {
  opening: number;
}

export interface Notes {
  card: OpenCard | null;
  clear: () => void;
  close: () => void;
  commit: () => Note[];
  draft: string;
  forgetRemoved: () => void;
  list: Note[];
  open: (target: NoteCardTarget) => void;
  remove: (id: number) => void;
  /** The notes the last clear or delete took, while that can be undone. */
  removed: Note[] | null;
  restore: () => void;
  setDraft: (draft: string) => void;
}

let nextNoteId = 1;
let openings = 0;

function takeOpening(): number {
  openings += 1;
  return openings;
}

function committed(
  list: Note[],
  card: NoteCardTarget,
  options: { draft: string; instances: OverrideInstance[] }
): Note[] {
  const text = options.draft.trim();
  if (text === "") {
    return list;
  }
  if (card.noteId !== null) {
    return list.map((note) =>
      note.id === card.noteId ? { ...note, text } : note
    );
  }
  const { element } = card;
  const context = contextOf(element, options.instances);
  return [...list, { context, element, id: nextNoteId++, text }];
}

function useUndoableList() {
  const list = shallowRef<Note[]>([]);
  const removed = shallowRef<Note[] | null>(null);
  const drop = (isKept: (note: Note) => boolean): Note[] => {
    const kept = list.value.filter(isKept);
    removed.value = list.value.filter((note) => !isKept(note));
    list.value = kept;
    return kept;
  };
  const restore = () => {
    list.value = [...list.value, ...(removed.value ?? [])].toSorted(
      (a, b) => a.id - b.id
    );
    removed.value = null;
  };
  return {
    drop,
    forgetRemoved: () => {
      removed.value = null;
    },
    list,
    removed,
    restore,
  };
}

interface CommitState {
  card: ShallowRef<OpenCard | null>;
  draft: ShallowRef<string>;
  drop: (isKept: (note: Note) => boolean) => Note[];
  instances: () => OverrideInstance[];
  list: ShallowRef<Note[]>;
}

function commitNotes(state: CommitState): Note[] {
  const currentCard = state.card.value;
  const currentDraft = state.draft.value;
  state.card.value = null;
  state.draft.value = "";
  if (
    currentCard !== null &&
    currentCard.noteId !== null &&
    currentDraft.trim() === ""
  ) {
    return state.drop(({ id }) => id !== currentCard.noteId);
  }
  const next = currentCard
    ? committed(state.list.value, currentCard, {
        draft: currentDraft,
        instances: state.instances(),
      })
    : state.list.value;
  state.list.value = next;
  return next;
}

interface OpenState extends CommitState {
  commit: () => Note[];
  components: () => readonly string[];
  target: NoteCardTarget;
}

function openNote(state: OpenState): void {
  const kept =
    state.draft.value.trim() === "" ? state.list.value : state.commit();
  locate(state.target.element, state.components());
  state.card.value = { ...state.target, opening: takeOpening() };
  state.draft.value =
    kept.find(({ id }) => id === state.target.noteId)?.text ?? "";
}

export function useNotes(
  instances: () => OverrideInstance[],
  components: () => readonly string[]
): ComputedRef<Notes> {
  const { drop, forgetRemoved, list, removed, restore } = useUndoableList();
  const card = shallowRef<OpenCard | null>(null);
  const draft = shallowRef("");
  const close = () => {
    card.value = null;
    draft.value = "";
  };
  const state = { card, draft, drop, instances, list };
  const commit = (): Note[] => commitNotes(state);
  const open = (target: NoteCardTarget) => {
    openNote({ ...state, commit, components, target });
  };
  const remove = (id: number) => {
    drop((note) => note.id !== id);
    if (card.value?.noteId === id) {
      close();
    }
  };
  const clear = () => {
    drop(() => false);
    close();
  };
  return computed(() => ({
    card: card.value,
    clear,
    close,
    commit,
    draft: draft.value,
    forgetRemoved,
    list: list.value,
    open,
    remove,
    removed: removed.value,
    restore,
    setDraft: (nextDraft: string) => {
      draft.value = nextDraft;
    },
  }));
}
