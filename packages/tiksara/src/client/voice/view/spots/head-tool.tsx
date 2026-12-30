import { shallowRef, useId, type VNodeChild } from "vue";

import { Popover, popoverTrigger } from "../../../shell/floating/popover";
import { attached } from "../../../view/attached";
import { view } from "../../../view/view";
import { closesOnEscape } from "../tray-dismiss";

const TOOL_PLACING = {
  align: "end",
  collisionPadding: 8,
  side: "bottom",
  sideOffset: 6,
} as const;

interface HeadToolProps {
  icon: () => VNodeChild;
  name: string;
}

export const HeadTool = view<HeadToolProps>(
  "HeadTool",
  { icon: null, name: null },
  (props, { slots }) => {
    const isOpen = shallowRef(false);
    const button = shallowRef<HTMLButtonElement | null>(null);
    const popupId = useId();
    const titleId = useId();
    const close = () => {
      isOpen.value = false;
    };
    const escape = closesOnEscape(() => ({ close, isOpen: isOpen.value }));
    return () => (
      <>
        <span class="dt-head-tool" {...attached(escape)}>
          <button
            aria-label={props.name}
            class="icon-btn"
            onClick={() => {
              isOpen.value = !isOpen.value;
            }}
            ref={button}
            title={props.name}
            type="button"
            {...popoverTrigger(isOpen.value, popupId)}
          >
            {props.icon()}
          </button>
        </span>
        <Popover
          anchor={() => button.value}
          hasPopups
          isOpen={isOpen.value}
          labelledBy={titleId}
          onClose={close}
          placing={TOOL_PLACING}
          popupClass="dt-popover dt-voice-tray dt-head-tray"
          popupId={popupId}
          trigger={() => button.value}
        >
          <div>
            <h2 class="dt-head-tray-title" id={titleId}>
              {props.name}
            </h2>
            {slots.default?.()}
          </div>
        </Popover>
      </>
    );
  }
);
