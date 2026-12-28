import { shallowRef, useId } from "vue";

import { MinusIcon, PlusIcon } from "../../../shell/icons";
import { view } from "../../../view/view";
import { type About, ChoiceName } from "./choice";

const LARGE_STEP = 10;
const SCRUB_PX_PER_STEP = 8;

interface NumberFieldProps {
  about: About;
  max: number;
  min: number;
  name: string;
  onChange: (value: number) => void;
  value: number;
}

function keyedValue(
  { key, shiftKey }: KeyboardEvent,
  { max, min, value }: NumberFieldProps
): number | undefined {
  const step = shiftKey ? LARGE_STEP : 1;
  const values = new Map([
    ["ArrowDown", value - step],
    ["ArrowUp", value + step],
    ["End", max],
    ["Home", min],
  ]);
  return values.get(key);
}

function useNumber(props: NumberFieldProps) {
  // What is being typed, which can be no number yet.
  const typed = shallowRef<string | null>(null);
  const change = (value: number) => {
    const next = Math.min(Math.max(Math.round(value), props.min), props.max);
    if (next !== props.value) {
      props.onChange(next);
    }
  };
  const set = (value: number) => {
    typed.value = null;
    change(value);
  };
  return {
    onBlur: () => {
      typed.value = null;
    },
    onInput: ({ currentTarget }: Event) => {
      if (currentTarget instanceof HTMLInputElement) {
        const text = currentTarget.value;
        typed.value = text;
        if (text.trim() !== "" && Number.isFinite(Number(text))) {
          change(Number(text));
        }
      }
    },
    onKeydown: (event: KeyboardEvent) => {
      const next = keyedValue(event, props);
      if (next !== undefined) {
        event.preventDefault();
        set(next);
      }
    },
    set,
    text: () => typed.value ?? String(props.value),
  };
}

/** Dragging the field's name sideways counts up or down. */
function scrubHandlers(props: NumberFieldProps, set: (value: number) => void) {
  let from: { value: number; x: number } | null = null;
  const stop = () => {
    from = null;
  };
  return {
    onLostpointercapture: stop,
    onPointerdown: (event: PointerEvent) => {
      const { button, clientX, currentTarget, pointerId, target } = event;
      const isOnTip =
        target instanceof Element && target.closest("button") !== null;
      const area = currentTarget instanceof HTMLElement ? currentTarget : null;
      if (area && button === 0 && !isOnTip) {
        event.preventDefault();
        area.setPointerCapture(pointerId);
        from = { value: props.value, x: clientX };
      }
    },
    onPointermove: ({ clientX }: PointerEvent) => {
      if (from) {
        set(from.value + Math.trunc((clientX - from.x) / SCRUB_PX_PER_STEP));
      }
    },
    onPointerup: stop,
  };
}

interface StepButtonProps {
  isAtEnd: boolean;
  name: string;
  onStep: () => void;
}

// The arrow keys do the same from the field, so Tab skips it.
const StepButton = view<StepButtonProps>(
  "StepButton",
  { isAtEnd: null, name: null, onStep: null },
  (props, { slots }) =>
    () => (
      <button
        aria-label={props.name}
        class="dt-number-field-step"
        disabled={props.isAtEnd}
        onClick={props.onStep}
        tabindex={-1}
        type="button"
      >
        {slots.default?.()}
      </button>
    )
);

/** A whole number, typed, stepped or scrubbed, never outside `min` and `max`. */
export const NumberField = view<NumberFieldProps>(
  "NumberField",
  {
    about: null,
    max: null,
    min: null,
    name: null,
    onChange: null,
    value: null,
  },
  (props) => {
    const labelId = useId();
    const tipId = useId();
    const { set, text, ...handlers } = useNumber(props);
    const scrub = scrubHandlers(props, set);
    const stepBy = (by: number) => () => {
      set(props.value + by);
    };
    return () => {
      const { about, max, min, name, value } = props;
      return (
        <div class="dt-voice-field dt-number-field">
          <span class="dt-number-field-scrub" role="presentation" {...scrub}>
            <ChoiceName
              about={about}
              labelId={labelId}
              name={name}
              tipId={tipId}
            />
          </span>
          <div class="dt-number-field-group" role="group">
            <StepButton
              isAtEnd={value <= min}
              name="Decrease"
              onStep={stepBy(-1)}
            >
              <MinusIcon />
            </StepButton>
            <input
              aria-labelledby={labelId}
              autocomplete="off"
              class="dt-number-field-input"
              inputmode="numeric"
              type="text"
              value={text()}
              {...handlers}
            />
            <StepButton
              isAtEnd={value >= max}
              name="Increase"
              onStep={stepBy(1)}
            >
              <PlusIcon />
            </StepButton>
          </div>
        </div>
      );
    };
  }
);
