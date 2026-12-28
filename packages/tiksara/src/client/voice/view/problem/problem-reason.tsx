import type { VNodeChild } from "vue";

import { AlertIcon } from "../../../shell/icons";
import { view } from "../../../view/view";

export const RETRY_NAME = "Try again";

export interface Reason {
  hint: () => VNodeChild;
  /** Null when trying again can't help. */
  onRetry: (() => void) | null;
}

interface ProblemReasonProps extends Reason {
  id: string;
}

export const ProblemReason = view<ProblemReasonProps>(
  "ProblemReason",
  { hint: null, id: null, onRetry: null },
  (props) => () => {
    const { hint, id, onRetry } = props;
    return (
      <p class="dt-voice-reason" id={id} role="alert">
        <AlertIcon />
        <span>
          {hint()}
          {onRetry !== null && (
            <button class="dt-voice-link" onClick={onRetry} type="button">
              {RETRY_NAME}
            </button>
          )}
        </span>
      </p>
    );
  }
);
