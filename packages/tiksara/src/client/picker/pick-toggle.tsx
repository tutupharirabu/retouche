import { shallowRef } from "vue";

import { claimLostFocus } from "../shell/focused-element";
import { PickIcon } from "../shell/icons";
import { afterRender } from "../view/after-render";
import { view } from "../view/view";

interface PickToggleProps {
  isDisabled?: boolean;
  isPicking: boolean;
  onToggle: () => void;
}

export const PickToggle = view<PickToggleProps>(
  "PickToggle",
  { isDisabled: null, isPicking: null, onToggle: null },
  (props) => {
    const buttonRef = shallowRef<HTMLButtonElement | null>(null);
    let wasPicking = props.isPicking;

    afterRender(
      () => [props.isPicking],
      ([isPicking]) => {
        if (wasPicking && !isPicking) {
          claimLostFocus(buttonRef.value);
        }
        wasPicking = isPicking;
      }
    );

    return () => {
      const { isDisabled, isPicking, onToggle } = props;
      return (
        <button
          aria-label="Pick an element"
          aria-pressed={isPicking}
          class="icon-btn dt-pick-toggle"
          disabled={isDisabled}
          onClick={onToggle}
          ref={buttonRef}
          title={
            isPicking ? "Stop picking (Esc)" : "Pick an element on the page"
          }
          type="button"
        >
          <PickIcon />
        </button>
      );
    };
  }
);
