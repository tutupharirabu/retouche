import { defineComponent, shallowRef, useId } from "vue";

import { TabGlide } from "../../../tabs/tab-glide";
import { type Attach, attached } from "../../../view/attached";
import { view } from "../../../view/view";
import { type About, ChoiceName } from "./choice-name";

export { type About, ChoiceName, described } from "./choice-name";
export { SelectField } from "./select/select-field";
export type { SelectOption } from "./select/select-options";

export interface ChoiceOption<T> {
  label: string;
  value: T;
}

interface ChoiceProps<T> {
  about: About;
  chosenRef?: Attach | undefined;
  name: string;
  onPick: (value: T) => void;
  options: ChoiceOption<T>[];
  value: T | null;
}

interface SwitchFieldProps {
  about: About;
  isOn: boolean;
  name: string;
  onToggle: (isOn: boolean) => void;
}

export const SwitchField = view<SwitchFieldProps>(
  "SwitchField",
  { about: null, isOn: null, name: null, onToggle: null },
  (props) => {
    const labelId = useId();
    const tipId = useId();
    return () => {
      const { about, isOn, name, onToggle } = props;
      return (
        <span class="dt-voice-field dt-voice-switch-field">
          <ChoiceName
            about={about}
            labelId={labelId}
            name={name}
            tipId={tipId}
          />
          <button
            aria-checked={isOn}
            aria-describedby={about === null ? undefined : tipId}
            aria-labelledby={labelId}
            class="dt-voice-switch"
            data-checked={isOn ? "" : undefined}
            onClick={() => {
              onToggle(!isOn);
            }}
            role="switch"
            type="button"
          >
            <span class="dt-voice-switch-thumb" />
          </button>
        </span>
      );
    };
  }
);

interface OnlyChoiceProps {
  about: About;
  chosenRef?: Attach | undefined;
  label: string;
  name: string;
}

const OnlyChoice = view<OnlyChoiceProps>(
  "OnlyChoice",
  { about: null, chosenRef: null, label: null, name: null },
  (props) => {
    const id = useId();
    const tipId = useId();
    return () => (
      <div
        aria-describedby={props.about === null ? undefined : tipId}
        aria-labelledby={id}
        class="dt-voice-field"
        role="group"
        tabindex={props.chosenRef === undefined ? undefined : -1}
        {...(props.chosenRef === undefined ? {} : attached(props.chosenRef))}
      >
        <ChoiceName
          about={props.about}
          labelId={id}
          name={props.name}
          tipId={tipId}
        />
        <span>{props.label}</span>
      </div>
    );
  }
);

export const Choice = defineComponent(
  <T extends boolean | string>(props: ChoiceProps<T>) => {
    const id = useId();
    const tipId = useId();
    return () => {
      const { about, chosenRef, name, onPick, options, value } = props;
      const [only, ...others] = options;
      if (only !== undefined && others.length === 0) {
        return (
          <OnlyChoice
            about={about}
            chosenRef={chosenRef}
            label={only.label}
            name={name}
          />
        );
      }
      return (
        <div class="dt-voice-choice">
          <ChoiceName about={about} labelId={id} name={name} tipId={tipId} />
          <div
            aria-describedby={about === null ? undefined : tipId}
            aria-labelledby={id}
            class="dt-voice-segments dt-well"
            role="group"
          >
            <TabGlide />
            {options.map((option) => (
              <button
                aria-pressed={option.value === value}
                class="dt-tab"
                key={String(option.value)}
                onClick={() => {
                  onPick(option.value);
                }}
                title={option.label}
                type="button"
                {...(option.value === value && chosenRef !== undefined
                  ? attached(chosenRef)
                  : {})}
              >
                <span>{option.label}</span>
              </button>
            ))}
          </div>
        </div>
      );
    };
  },
  {
    name: "Choice",
    props: ["about", "chosenRef", "name", "onPick", "options", "value"],
  }
);

interface ArmedButtonProps {
  confirmName: string;
  // Names the button while its children are an icon; armed, the confirm text names it.
  label?: string;
  onConfirm: () => void;
}

export const ArmedButton = view<ArmedButtonProps>(
  "ArmedButton",
  { confirmName: null, label: null, onConfirm: null },
  (props, { slots }) => {
    const isArmed = shallowRef(false);
    const press = () => {
      const isConfirmed = isArmed.value;
      isArmed.value = !isConfirmed;
      if (isConfirmed) {
        props.onConfirm();
      }
    };
    return () => {
      const name = isArmed.value ? undefined : props.label;
      return (
        <button
          aria-label={name}
          data-armed={isArmed.value}
          onBlur={() => {
            isArmed.value = false;
          }}
          onClick={press}
          title={name}
          type="button"
        >
          {isArmed.value ? props.confirmName : slots.default?.()}
        </button>
      );
    };
  }
);
