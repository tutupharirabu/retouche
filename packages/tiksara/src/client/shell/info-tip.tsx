import type { VNodeChild } from "vue";

import { view } from "../view/view";
import { Tooltip } from "./floating/tooltip";
import { InfoIcon } from "./icons";

const TIP_GAP = 4;
const TIP_OUTDENT = -6;
const TIP_EDGE_MARGIN = 8;

export function dismissOnEscape(
  dismiss: () => void
): (root: HTMLElement) => () => void {
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      event.preventDefault();
      dismiss();
    }
  };
  return (root) => {
    root.addEventListener("keydown", onKeyDown);
    return () => {
      root.removeEventListener("keydown", onKeyDown);
    };
  };
}

interface InfoTipProps {
  about: string;
  id: string;
  // Text that opens the tip in place of the info icon, and names it.
  label?: (() => VNodeChild) | undefined;
}

export const InfoTip = view<InfoTipProps>(
  "InfoTip",
  { about: null, id: null, label: null },
  (props, { slots }) =>
    () => (
      <Tooltip
        align="start"
        alignOffset={TIP_OUTDENT}
        collisionPadding={TIP_EDGE_MARGIN}
        delay={0}
        isKept
        popupClass="dt-tip dt-info-tip"
        popupId={props.id}
        side="bottom"
        sideOffset={TIP_GAP}
        tip={() => slots.default?.()}
        trigger={(trigger) => (
          <button
            {...trigger}
            aria-describedby={props.id}
            aria-label={props.label ? undefined : `About ${props.about}`}
            class={props.label ? "dt-info-text" : "dt-info-button"}
            type="button"
          >
            {props.label ? props.label() : <InfoIcon />}
          </button>
        )}
      />
    )
);
