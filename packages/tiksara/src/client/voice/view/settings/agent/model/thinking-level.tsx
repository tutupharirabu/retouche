// Ported from control-ui's thinking-level.
import {
  type ComputedRef,
  type Ref,
  type ShallowRef,
  computed,
  shallowRef,
  useId,
} from "vue";

import { attached } from "../../../../../view/attached";
import { view } from "../../../../../view/view";

interface ThinkingLevel {
  label: string;
  value: string;
}

// How many plain cells the picked cell spans once it widens to fit its name.
const PICKED_GROW = 3.4;
// How far the pill leans toward a hovered level.
const LEAN_PX = 6;

const BRAIN_LOBES =
  "M7.3 3.2C7.3 2.4 6.6 1.9 5.8 2.1C5 1.8 4.1 2.3 4 3.2C2.9 3.4 2.3 4.4 2.6 5.4C1.7 6 1.5 7.3 2.1 8.1C1.5 9 1.8 10.3 2.8 10.7C2.9 11.8 3.8 12.6 4.9 12.5C5.4 13.4 6.5 13.8 7.3 13.2Z";
const BRAIN_TOP = 1.9;
const BRAIN_BOTTOM = 13.7;

const BrainLobes = view<Record<string, never>>("BrainLobes", {}, () => () => (
  <>
    <path d={BRAIN_LOBES} />
    <path d={BRAIN_LOBES} transform="matrix(-1 0 0 1 16 0)" />
  </>
));

export function levelDepth(
  levels: readonly ThinkingLevel[],
  value: string | undefined
): number {
  const stop = levels.findIndex((level) => level.value === value);
  if (stop === -1) {
    return 0;
  }
  return levels.length > 1 ? stop / (levels.length - 1) : 1;
}

function clipTop(depth: number): number {
  return (
    Math.round((BRAIN_BOTTOM - (BRAIN_BOTTOM - BRAIN_TOP) * depth) * 100) / 100
  );
}

interface ThinkingBrainProps {
  depth: number;
}

export const ThinkingBrain = view<ThinkingBrainProps>(
  "ThinkingBrain",
  { depth: null },
  (props) => {
    const clipId = `dt-thinking-${useId().replaceAll(/[^\w-]/gu, "")}`;
    return () => (
      <svg
        aria-hidden="true"
        class="dt-thinking-brain"
        fill="currentColor"
        viewBox="0 0 16 16"
      >
        <clipPath id={clipId}>
          <rect height={16} width={16} y={clipTop(props.depth)} />
        </clipPath>
        <g opacity={0.35}>
          <BrainLobes />
        </g>
        <g clip-path={`url(#${clipId})`}>
          <BrainLobes />
        </g>
      </svg>
    );
  }
);

function leanToward(hovered: number | undefined, shown: number): number {
  if (hovered === undefined || shown === -1 || hovered === shown) {
    return 0;
  }
  return hovered > shown ? LEAN_PX : -LEAN_PX;
}

// Where the pill's edge sits: the cells before it, in units of a plain cell, plus a lean.
function pillEdge(span: number, units: number, offset: number): string {
  return `calc(var(--dt-thinking-pad) + (100% - 2 * var(--dt-thinking-pad)) * ${span / units} + ${offset}px)`;
}

// The select around the ramp reads arrows and letters as moving through its models.
function keepFromList(event: KeyboardEvent): void {
  event.stopPropagation();
}

function nearestStop(
  cells: readonly (HTMLElement | null)[],
  clientX: number
): number | undefined {
  let nearest: number | undefined;
  let nearestDistance = Number.POSITIVE_INFINITY;
  for (const [stop, cell] of cells.entries()) {
    if (cell !== null) {
      const { left, right } = cell.getBoundingClientRect();
      const distance = Math.max(left - clientX, clientX - right, 0);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearest = stop;
      }
    }
  }
  return nearest;
}

interface ShownLevel {
  commit: (stop: number | undefined) => void;
  dragged: ShallowRef<number | undefined>;
  isForward: ShallowRef<boolean>;
  // A keyboard step: it moves and writes at once.
  jumpTo: (stop: number) => void;
  moveTo: (stop: number) => void;
  shown: ComputedRef<number>;
}

// The level on show: the one a drag sits on, else the picked one. A drag writes only where it ends.
function createShownLevel(
  levels: () => readonly ThinkingLevel[],
  value: () => string | undefined,
  onPick: (value: string) => void
): ShownLevel {
  const dragged = shallowRef<number | undefined>();
  const isForward = shallowRef(true);
  const settled = computed(() =>
    levels().findIndex((level) => level.value === value())
  );
  const shown = computed(() => dragged.value ?? settled.value);
  const commit = (stop: number | undefined) => {
    dragged.value = undefined;
    const level = stop === undefined ? undefined : levels()[stop];
    if (level !== undefined && stop !== settled.value) {
      onPick(level.value);
    }
  };
  return {
    commit,
    dragged,
    isForward,
    jumpTo(stop) {
      isForward.value = stop > shown.value;
      commit(stop);
    },
    moveTo(stop) {
      if (stop !== shown.value) {
        isForward.value = stop > shown.value;
      }
      dragged.value = stop;
    },
    shown,
  };
}

interface RampPointer {
  cells: (HTMLElement | null)[];
  handlers: {
    onLostpointercapture: () => void;
    onPointercancel: () => void;
    onPointerdown: (event: PointerEvent) => void;
    onPointerleave: () => void;
    onPointermove: (event: PointerEvent) => void;
    onPointerup: () => void;
  };
  lean: ComputedRef<number>;
}

function capturePointer(event: PointerEvent): void {
  event.preventDefault();
  if (event.currentTarget instanceof HTMLElement) {
    event.currentTarget.setPointerCapture(event.pointerId);
  }
}

function createRampPointer(
  level: ShownLevel,
  isInert: () => boolean,
  input: Readonly<Ref<HTMLInputElement | null>>
): RampPointer {
  const cells: (HTMLElement | null)[] = [];
  const hovered = shallowRef<number | undefined>();
  const end = () => {
    if (level.dragged.value !== undefined) {
      level.commit(level.dragged.value);
    }
  };
  const onPointerdown = (event: PointerEvent) => {
    const stop = nearestStop(cells, event.clientX);
    if (isInert() || event.button !== 0 || stop === undefined) {
      return;
    }
    capturePointer(event);
    hovered.value = undefined;
    input.value?.focus({ preventScroll: true });
    level.moveTo(stop);
  };
  const onPointermove = (event: PointerEvent) => {
    const stop = nearestStop(cells, event.clientX);
    if (isInert() || stop === undefined) {
      return;
    }
    if (level.dragged.value !== undefined) {
      level.moveTo(stop);
    } else if (event.pointerType === "mouse") {
      hovered.value = stop;
    }
  };
  const onPointerleave = () => {
    hovered.value = undefined;
  };
  return {
    cells,
    handlers: {
      onLostpointercapture: end,
      onPointercancel: end,
      onPointerdown,
      onPointerleave,
      onPointermove,
      onPointerup: end,
    },
    lean: computed(() => leanToward(hovered.value, level.shown.value)),
  };
}

interface RampPillProps {
  isForward: boolean;
  lastStop: number;
  lean: number;
  shown: number;
}

const RampPill = view<RampPillProps>(
  "RampPill",
  { isForward: null, lastStop: null, lean: null, shown: null },
  (props) => () => {
    const units = props.lastStop + PICKED_GROW;
    return (
      <span
        aria-hidden="true"
        class="dt-thinking-pill"
        data-forward={props.isForward}
        style={{
          left: pillEdge(props.shown, units, Math.min(props.lean, 0)),
          right: pillEdge(
            props.lastStop - props.shown,
            units,
            -Math.max(props.lean, 0)
          ),
        }}
      />
    );
  }
);

interface RampStopsProps {
  cells: (HTMLElement | null)[];
  levels: readonly ThinkingLevel[];
  shown: number;
}

const RampStops = view<RampStopsProps>(
  "RampStops",
  { cells: null, levels: null, shown: null },
  (props) => () => {
    const lastStop = Math.max(props.levels.length - 1, 0);
    return props.levels.map((level, stop) => (
      <span
        aria-hidden="true"
        class="dt-thinking-stop"
        data-passed={props.shown !== -1 && stop < props.shown}
        data-picked={stop === props.shown}
        key={level.value}
        {...attached((cell) => {
          props.cells[stop] = cell;
          return () => {
            props.cells[stop] = null;
          };
        })}
        style={{ flexGrow: stop === props.shown ? PICKED_GROW : 1 }}
        // Only the picked stop spells its name; a pointer resting on another one reads it here.
        title={level.label}
      >
        <ThinkingBrain depth={lastStop === 0 ? 1 : stop / lastStop} />
        <span class="dt-thinking-stop-label">{level.label}</span>
      </span>
    ));
  }
);

function writeStop(level: ShownLevel, event: Event): void {
  if (!(event.currentTarget instanceof HTMLInputElement)) {
    return;
  }
  const target = event.currentTarget;
  const stop = Number(target.value);
  if (level.dragged.value === undefined) {
    level.jumpTo(stop);
  } else {
    level.moveTo(stop);
  }
  target.value = String(Math.max(level.shown.value, 0));
}

interface RampInputProps {
  inputRef: Ref<HTMLInputElement | null>;
  isInert: boolean;
  label: string;
  level: ShownLevel;
  levels: readonly ThinkingLevel[];
}

const RampInput = view<RampInputProps>(
  "RampInput",
  { inputRef: null, isInert: null, label: null, level: null, levels: null },
  (props) => () => (
    <input
      aria-label={props.label}
      aria-valuetext={props.levels[props.level.shown.value]?.label}
      class="dt-thinking-input"
      disabled={props.isInert}
      max={Math.max(props.levels.length - 1, 0)}
      min={0}
      onInput={(event) => {
        writeStop(props.level, event);
      }}
      onKeydown={keepFromList}
      ref={props.inputRef}
      step={1}
      type="range"
      value={String(Math.max(props.level.shown.value, 0))}
    />
  )
);

interface ThinkingRampProps {
  isDisabled: boolean;
  label: string;
  levels: readonly ThinkingLevel[];
  onPick: (value: string) => void;
  value: string | undefined;
}

// A hidden range input is the control for keyboards and assistive tech; pointers land on the cells.
export const ThinkingRamp = view<ThinkingRampProps>(
  "ThinkingRamp",
  {
    isDisabled: null,
    label: null,
    levels: null,
    onPick: null,
    value: null,
  },
  (props) => {
    const input = shallowRef<HTMLInputElement | null>(null);
    const level = createShownLevel(
      () => props.levels,
      () => props.value,
      (value) => {
        props.onPick(value);
      }
    );
    const isInert = computed(
      () => props.isDisabled || props.levels.length === 0
    );
    const pointer = createRampPointer(level, () => isInert.value, input);
    return () => (
      <div aria-disabled={isInert.value} class="dt-thinking">
        <div class="dt-thinking-track" {...pointer.handlers}>
          {level.shown.value !== -1 && (
            <RampPill
              isForward={level.isForward.value}
              lastStop={Math.max(props.levels.length - 1, 0)}
              lean={pointer.lean.value}
              shown={level.shown.value}
            />
          )}
          <RampStops
            cells={pointer.cells}
            levels={props.levels}
            shown={level.shown.value}
          />
          <RampInput
            inputRef={input}
            isInert={isInert.value}
            label={props.label}
            level={level}
            levels={props.levels}
          />
        </div>
      </div>
    );
  }
);
