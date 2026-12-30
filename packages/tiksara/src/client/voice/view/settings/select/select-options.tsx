import { shallowRef, useId, type VNodeChild } from "vue";

import { CheckIcon } from "../../../../shell/icons";
import { afterRender } from "../../../../view/after-render";
import { view } from "../../../../view/view";
import { type ListedOption, useListbox } from "./use-listbox";

// An option of a select: its hint shows under its label in the list, never on the trigger.
export interface SelectOption extends ListedOption {
  // A control on the option itself, like deleting it, that never picks it.
  action?: () => VNodeChild;
  hint?: () => VNodeChild;
  // A mark before the label, in the list and on the trigger.
  icon?: () => VNodeChild;
}

// The option around an action takes a press on it as picking the option; Escape and arrows still reach the list.
function keepFromOption(event: Event): void {
  event.stopPropagation();
}

function keepPressFromOption(event: KeyboardEvent): void {
  if (event.key === "Enter" || event.key === " ") {
    event.stopPropagation();
  }
}

const OptionAction = view("OptionAction", {}, (_props, { slots }) => () => (
  <span
    class="dt-voice-select-action"
    // A wrapper only: the button inside is what assistive tech meets.
    role="presentation"
    onClick={keepFromOption}
    onKeydown={keepPressFromOption}
    onMouseup={keepFromOption}
    onPointerdown={keepFromOption}
  >
    {slots.default?.()}
  </span>
));

interface SelectItemProps {
  isHighlighted: boolean;
  isPicked: boolean;
  onHighlight: () => void;
  onPick: () => void;
  option: SelectOption;
}

const SelectItem = view<SelectItemProps>(
  "SelectItem",
  {
    isHighlighted: null,
    isPicked: null,
    onHighlight: null,
    onPick: null,
    option: null,
  },
  (props) => {
    const labelId = useId();
    const hintId = useId();
    return () => {
      const { isHighlighted, isPicked, option } = props;
      const { action, hint, icon, isDisabled = false, label } = option;
      return (
        <div
          aria-describedby={hint === undefined ? undefined : hintId}
          aria-disabled={isDisabled ? true : undefined}
          aria-labelledby={labelId}
          aria-selected={isPicked}
          class="dt-voice-select-item"
          data-disabled={isDisabled ? "" : undefined}
          data-highlighted={isHighlighted ? "" : undefined}
          data-selected={isPicked ? "" : undefined}
          onClick={props.onPick}
          onPointermove={() => {
            if (!isHighlighted) {
              props.onHighlight();
            }
          }}
          role="option"
          tabindex={-1}
        >
          {icon?.()}
          <span class="dt-voice-select-text">
            <span id={labelId}>{label}</span>
            {hint !== undefined && (
              <span class="dt-voice-select-hint" id={hintId}>
                {hint()}
              </span>
            )}
          </span>
          {action && <OptionAction>{action()}</OptionAction>}
          {isPicked && (
            <span aria-hidden="true" class="dt-voice-select-check">
              <CheckIcon />
            </span>
          )}
        </div>
      );
    };
  }
);

interface SelectOptionsProps {
  labelId: string;
  listId: string;
  onPick: (value: string) => void;
  options: SelectOption[];
  value: string | null;
}

export const SelectOptions = view<SelectOptionsProps>(
  "SelectOptions",
  { labelId: null, listId: null, onPick: null, options: null, value: null },
  (props) => {
    const list = shallowRef<HTMLElement | null>(null);
    const { highlight, highlighted, onKeydown, pick, reveal } = useListbox({
      list,
      listed: () => props.options,
      onPick: (value) => {
        props.onPick(value);
      },
      value: props.value,
    });
    afterRender(() => [], reveal);
    return () => (
      <div
        aria-labelledby={props.labelId}
        class="dt-voice-select-list"
        id={props.listId}
        onKeydown={onKeydown}
        ref={list}
        role="listbox"
        tabindex={-1}
      >
        {props.options.map((option, index) => (
          <SelectItem
            isHighlighted={index === highlighted.value}
            isPicked={option.value === props.value}
            key={option.value}
            onHighlight={() => {
              highlight(index);
            }}
            onPick={() => {
              pick(option);
            }}
            option={option}
          />
        ))}
      </div>
    );
  }
);
