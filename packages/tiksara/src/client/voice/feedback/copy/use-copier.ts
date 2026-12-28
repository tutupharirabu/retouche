import { computed, type ComputedRef, type Ref, shallowRef } from "vue";

import type { ReviewItem } from "../../../../voice/review-items";
import { copyText } from "../../../shell/copy/copy-text";
import { COPY_FEEDBACK_MS } from "../../../shell/prompt-button";
import { afterRender } from "../../../view/after-render";

export type CopyState = "copied" | "failed" | "working";

export interface CopyRequest {
  anchor: Element;
  format: (items: ReviewItem[]) => string;
  items: ReviewItem[];
  key: string;
}

export interface Copier {
  // Resolves true once the text is on the clipboard.
  copy: (request: CopyRequest) => Promise<boolean>;
  stateOf: (key: string) => CopyState | null;
}

interface ShownCopy {
  key: string;
  state: CopyState;
}

/** What the last copy came to, until its feedback has been read. */
function useShownCopy(): Ref<ShownCopy | null> {
  const shown = shallowRef<ShownCopy | null>(null);
  afterRender(
    () => [shown.value],
    ([current]) => {
      if (!current || current.state === "working") {
        return;
      }
      const timer = window.setTimeout(() => {
        shown.value = null;
      }, COPY_FEEDBACK_MS);
      return () => {
        window.clearTimeout(timer);
      };
    }
  );
  return shown;
}

/**
 * Copies what a request asks for, as `textOf` writes it.
 * The clipboard holds one text and the buttons share one state, so the last press owns both.
 */
export function useCopier(
  textOf: (request: CopyRequest) => Promise<string> | string
): ComputedRef<Copier> {
  let presses = 0;
  const shown = useShownCopy();
  const copy = async (request: CopyRequest) => {
    const { key } = request;
    if (shown.value?.key === key && shown.value.state === "working") {
      return false;
    }
    presses += 1;
    const press = presses;
    const show = (state: CopyState) => {
      if (presses === press) {
        shown.value = { key, state };
      }
    };
    show("working");
    // The text can take a while to write; by then a later press may have filled the clipboard.
    const latestText = async () => {
      const text = await textOf(request);
      if (presses !== press) {
        throw new Error("A later copy took the clipboard.");
      }
      return text;
    };
    try {
      await copyText(latestText());
      show("copied");
      return true;
    } catch {
      show("failed");
      return false;
    }
  };
  const stateOf = (key: string) =>
    shown.value?.key === key ? shown.value.state : null;
  return computed(() => ({ copy, stateOf }));
}
