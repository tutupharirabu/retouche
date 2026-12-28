import { type Ref, shallowRef } from "vue";

const TYPING_MS = 750;
const OPTION = "[role='option']";

export interface ListedOption {
  isDisabled?: boolean;
  label: string;
  value: string;
}

export interface Listbox {
  highlight: (index: number) => void;
  highlighted: Readonly<Ref<number>>;
  onKeydown: (event: KeyboardEvent) => void;
  pick: (option: ListedOption) => void;
  reveal: () => void;
}

function steppedIndex(key: string, from: number, count: number) {
  const steps = new Map([
    ["ArrowDown", Math.min(from + 1, count - 1)],
    ["ArrowUp", Math.max(from - 1, 0)],
    ["End", count - 1],
    ["Home", 0],
  ]);
  return steps.get(key) ?? null;
}

/** Finds the option whose label starts with what is typed. The same letter again goes to the next one. */
function useTypeahead(labels: () => string[]) {
  let typed = "";
  let typedAt = 0;
  return (key: string, from: number): number | null => {
    const isGoingOn = Date.now() - typedAt < TYPING_MS && typed !== "";
    if (key.length !== 1 || (key === " " && !isGoingOn)) {
      return null;
    }
    const letter = key.toLocaleLowerCase();
    typed = isGoingOn && typed !== letter ? typed + letter : letter;
    typedAt = Date.now();
    const all = labels();
    const start = typed.length === 1 ? from + 1 : from;
    const offset = [...all.slice(start), ...all.slice(0, start)].findIndex(
      (label) => label.toLocaleLowerCase().startsWith(typed)
    );
    return offset === -1 ? null : (start + offset) % all.length;
  };
}

/** The keyboard and the highlight of an open list, starting on the picked option or on the first. */
export function useListbox(options: {
  list: Readonly<Ref<HTMLElement | null>>;
  listed: () => readonly ListedOption[];
  onPick: (value: string) => void;
  value: string | null;
}): Listbox {
  const { list, listed, onPick, value } = options;
  const picked = listed().findIndex((option) => option.value === value);
  const highlighted = shallowRef(Math.max(picked, 0));
  const typedMatch = useTypeahead(() => listed().map(({ label }) => label));
  const elementAt = (index: number) =>
    list.value?.querySelectorAll<HTMLElement>(OPTION)[index];
  const highlight = (index: number) => {
    highlighted.value = index;
    elementAt(index)?.focus({ preventScroll: true });
  };
  const reveal = () => {
    elementAt(highlighted.value)?.scrollIntoView({ block: "nearest" });
  };
  const pick = (option: ListedOption) => {
    if (option.isDisabled !== true) {
      onPick(option.value);
    }
  };
  const onKeydown = (event: KeyboardEvent) => {
    const { key } = event;
    const from = highlighted.value;
    const all = listed();
    const next = steppedIndex(key, from, all.length) ?? typedMatch(key, from);
    if (event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }
    if (next !== null) {
      highlight(next);
      reveal();
    } else if (key === "Enter" || key === " ") {
      const option = all[from];
      if (option) {
        pick(option);
      }
    } else {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
  };
  return { highlight, highlighted, onKeydown, pick, reveal };
}
