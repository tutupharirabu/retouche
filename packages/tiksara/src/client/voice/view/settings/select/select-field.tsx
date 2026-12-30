import { shallowRef, useId, type VNodeChild } from "vue";

import { Popover, popoverTrigger } from "../../../../shell/floating/popover";
import { ChevronDownIcon } from "../../../../shell/icons";
import { type Attach, attached } from "../../../../view/attached";
import { view } from "../../../../view/view";
import { type About, ChoiceName } from "../choice-name";
import { type SelectOption, SelectOptions } from "./select-options";

const SELECT_PLACING = {
  align: "end",
  collisionPadding: 8,
  side: "bottom",
  sideOffset: 4,
} as const;
const OPENING_KEYS = new Set(["ArrowDown", "ArrowUp"]);

interface SelectFieldProps {
  about: About;
  aside?: (() => VNodeChild) | undefined;
  footer?: (() => VNodeChild) | undefined;
  isDisabled?: boolean | undefined;
  name: string;
  onPick: (value: string) => void;
  options: SelectOption[];
  trail?: (() => VNodeChild) | undefined;
  triggerRef?: Attach | undefined;
  value: string | null;
}

interface SelectTriggerProps extends Pick<
  SelectFieldProps,
  "isDisabled" | "options" | "trail" | "value"
> {
  describedBy: string | undefined;
  isOpen: boolean;
  labelId: string;
  listId: string;
  onButton: Attach;
  onToggle: () => void;
}

const SelectTrigger = view<SelectTriggerProps>(
  "SelectTrigger",
  {
    describedBy: null,
    isDisabled: null,
    isOpen: null,
    labelId: null,
    listId: null,
    onButton: null,
    onToggle: null,
    options: null,
    trail: null,
    value: null,
  },
  (props) => () => {
    const picked = props.options.find(({ value }) => value === props.value);
    return (
      <button
        aria-describedby={props.describedBy}
        aria-labelledby={props.labelId}
        class="dt-voice-select"
        disabled={props.isDisabled}
        onClick={props.onToggle}
        onKeydown={(event) => {
          if (!props.isOpen && OPENING_KEYS.has(event.key)) {
            event.preventDefault();
            props.onToggle();
          }
        }}
        role="combobox"
        type="button"
        {...popoverTrigger(props.isOpen, props.listId, "listbox")}
        {...attached((button) => props.onButton(button))}
      >
        <span class="dt-voice-select-value">
          {picked?.icon?.()}
          {picked && <span class="dt-voice-select-label">{picked.label}</span>}
        </span>
        {props.trail?.()}
        <span aria-hidden="true" class="dt-voice-select-icon">
          <ChevronDownIcon />
        </span>
      </button>
    );
  }
);

interface SelectPopupProps extends Pick<
  SelectFieldProps,
  "footer" | "onPick" | "options" | "value"
> {
  isOpen: boolean;
  labelId: string;
  listId: string;
  onClose: () => void;
  trigger: () => HTMLElement | null;
}

const SelectPopup = view<SelectPopupProps>(
  "SelectPopup",
  {
    footer: null,
    isOpen: null,
    labelId: null,
    listId: null,
    onClose: null,
    onPick: null,
    options: null,
    trigger: null,
    value: null,
  },
  (props) => {
    const popupId = useId();
    const pick = (value: string) => {
      props.onClose();
      if (value !== props.value) {
        props.onPick(value);
      }
    };
    return () => (
      <Popover
        anchor={props.trigger}
        focusFirst={(popup) => popup.querySelector("[data-highlighted]")}
        isOpen={props.isOpen}
        onClose={props.onClose}
        placing={SELECT_PLACING}
        popupClass="dt-popover dt-voice-select-popup"
        popupId={popupId}
        trigger={props.trigger}
      >
        <SelectOptions
          labelId={props.labelId}
          listId={props.listId}
          onPick={pick}
          options={props.options}
          value={props.value}
        />
        {props.footer && (
          <div class="dt-voice-select-footer">{props.footer()}</div>
        )}
      </Popover>
    );
  }
);

const SELECT_FIELD_PROPS = {
  about: null,
  aside: null,
  footer: null,
  isDisabled: null,
  name: null,
  onPick: null,
  options: null,
  trail: null,
  triggerRef: null,
  value: null,
};

interface SelectControlProps extends Omit<SelectFieldProps, "about" | "name"> {
  describedBy: string | undefined;
  labelId: string;
}

const SelectControl = view<SelectControlProps>(
  "SelectControl",
  {
    aside: null,
    describedBy: null,
    footer: null,
    isDisabled: null,
    labelId: null,
    onPick: null,
    options: null,
    trail: null,
    triggerRef: null,
    value: null,
  },
  (props) => {
    const listId = useId();
    const isOpen = shallowRef(false);
    const button = shallowRef<HTMLElement | null>(null);
    const holdButton = (element: HTMLElement) => {
      button.value = element;
      return props.triggerRef?.(element);
    };
    return () => {
      const { aside, footer, labelId, onPick, options, value } = props;
      const shared = { isOpen: isOpen.value, labelId, listId, options, value };
      const trigger = (
        <SelectTrigger
          {...shared}
          describedBy={props.describedBy}
          isDisabled={props.isDisabled}
          onButton={holdButton}
          onToggle={() => {
            isOpen.value = !isOpen.value;
          }}
          trail={props.trail}
        />
      );
      return (
        <>
          {aside ? (
            <span class="dt-voice-field-end">
              {aside()}
              {trigger}
            </span>
          ) : (
            trigger
          )}
          <SelectPopup
            {...shared}
            footer={footer}
            onClose={() => {
              isOpen.value = false;
            }}
            onPick={onPick}
            trigger={() => button.value}
          />
        </>
      );
    };
  }
);

export const SelectField = view<SelectFieldProps>(
  "SelectField",
  SELECT_FIELD_PROPS,
  (props) => {
    const labelId = useId();
    const tipId = useId();
    return () => {
      const { about, name, ...control } = props;
      return (
        <span class="dt-voice-field">
          <ChoiceName
            about={about}
            labelId={labelId}
            name={name}
            tipId={tipId}
          />
          <SelectControl
            {...control}
            describedBy={about === null ? undefined : tipId}
            labelId={labelId}
          />
        </span>
      );
    };
  }
);
