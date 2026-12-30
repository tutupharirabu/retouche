import { type VNodeChild, useId } from "vue";

import { view } from "../view/view";
import { copyText } from "./copy/copy-text";
import { useBriefState } from "./copy/use-brief-state";
import { AlertIcon, CheckIcon } from "./icons";

export const COPY_FEEDBACK_MS = 1600;

type Outcome = "copied" | "failed";

const OUTCOMES: Record<Outcome, { icon: () => VNodeChild; label: string }> = {
  copied: { icon: () => <CheckIcon />, label: "Copied" },
  failed: { icon: () => <AlertIcon />, label: "Copy failed" },
};

interface PromptButtonProps {
  text: string;
  title: string;
}

export const PromptButton = view<PromptButtonProps>(
  "PromptButton",
  { text: null, title: null },
  (props, { slots }) => {
    const result = useBriefState<{ outcome: Outcome }>(COPY_FEEDBACK_MS);
    const buttonId = useId();
    const labelId = useId();

    const copy = async () => {
      try {
        await copyText(props.text);
        result.value = { outcome: "copied" };
      } catch {
        result.value = { outcome: "failed" };
      }
    };

    return () => {
      const outcome = result.value?.outcome ?? null;
      const shown = outcome ?? "copied";
      return (
        <div class="dt-prompt" data-outcome={outcome ?? undefined}>
          <span class="dt-prompt-label" id={labelId}>
            {slots.default?.()}
          </span>
          <button
            aria-labelledby={`${buttonId} ${labelId}`}
            class="dt-copy"
            id={buttonId}
            onClick={() => {
              void copy();
            }}
            title={props.title}
            type="button"
          >
            <span aria-hidden={outcome !== null}>Copy prompt</span>
            <span aria-hidden={outcome === null} data-outcome={shown}>
              {OUTCOMES[shown].icon()}
              {OUTCOMES[shown].label}
            </span>
          </button>
        </div>
      );
    };
  }
);
