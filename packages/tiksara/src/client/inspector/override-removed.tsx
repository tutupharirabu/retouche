import { shallowRef } from "vue";

import { presence } from "../motion/presence";
import type { OverrideInstance } from "../overrides/scan-overrides";
import { claimLostFocus } from "../shell/focused-element";
import { CheckIcon } from "../shell/icons";
import { afterRender } from "../view/after-render";
import { attached } from "../view/attached";
import { view } from "../view/view";

interface OverrideRemovedProps {
  next: OverrideInstance | null;
  onSelect: (instance: OverrideInstance) => void;
}

export const OverrideRemoved = view<OverrideRemovedProps>(
  "OverrideRemoved",
  { next: null, onSelect: null },
  (props) => {
    const headingRef = shallowRef<HTMLHeadingElement | null>(null);

    afterRender(
      () => [],
      () => {
        claimLostFocus(headingRef.value);
      }
    );

    return () => {
      const { next, onSelect } = props;
      return (
        <div class="dt-empty dt-outcome" {...attached(presence)} role="status">
          <span class="dt-outcome-mark">
            <CheckIcon />
          </span>
          <h2 class="dt-empty-title" ref={headingRef} tabindex={-1}>
            Override removed
          </h2>
          {next ? (
            <button
              class="dt-btn"
              data-variant="primary"
              onClick={() => {
                onSelect(next);
              }}
              type="button"
            >
              <span>Next override</span>
            </button>
          ) : (
            <p>No overrides left on this page.</p>
          )}
        </div>
      );
    };
  }
);
