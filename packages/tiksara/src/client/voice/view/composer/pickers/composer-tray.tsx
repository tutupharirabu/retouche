import {
  computed,
  type ComputedRef,
  nextTick,
  shallowRef,
  useId,
  type VNodeChild,
  watch,
} from "vue";

import { Popover, popoverTrigger } from "../../../../shell/floating/popover";
import { ChevronDownIcon } from "../../../../shell/icons";
import { view } from "../../../../view/view";
import {
  PHASE_TRAITS,
  PROBLEM_CHOICES,
  type ProblemChoice,
  type Recorder,
} from "../../../voice";
import { leaveTray } from "./tray-swap";

const TRAY_IDS = ["listening", "agent"] as const;

type TrayId = (typeof TRAY_IDS)[number];

/** What a tray shows, and what its button says of it. */
export interface TrayView {
  body: () => VNodeChild;
  /** The problems a choice in this tray can solve. */
  fixes: readonly ProblemChoice[];
  icon: () => VNodeChild;
  /** What it offers is not known yet: it holds its place under its name. */
  isBusy: boolean;
  isOffered: boolean;
  label: string;
  name: string;
}

export type TrayViews = Record<TrayId, TrayView>;

const TRAY_PLACING = {
  collisionPadding: 8,
  side: "top",
  staysPut: true,
} as const;

interface TrayState {
  isOpen: boolean;
  tray: TrayId;
}

export interface Trays {
  close: () => void;
  ids: Record<TrayId, string>;
  isOpen: boolean;
  popupId: string;
  show: (tray: TrayId) => void;
  tray: TrayId;
}

export function useTrays(views: () => TrayViews): ComputedRef<Trays> {
  const state = shallowRef<TrayState>({ isOpen: false, tray: "listening" });
  const base = useId();
  const ids = { agent: `${base}agent`, listening: `${base}listening` };
  const isShown = computed(
    () => state.value.isOpen && views()[state.value.tray].isOffered
  );
  const close = () => {
    state.value = { ...state.value, isOpen: false };
  };
  const show = (tray: TrayId) => {
    state.value = { isOpen: true, tray };
  };
  // A tray that stops being offered does not come back by itself.
  watch(isShown, (isStillShown) => {
    if (!isStillShown) {
      close();
    }
  });
  return computed(() => ({
    close,
    ids,
    isOpen: isShown.value,
    popupId: `${base}tray`,
    show,
    tray: state.value.tray,
  }));
}

function remedyTray(
  views: TrayViews,
  problem: Recorder["problem"]
): TrayId | undefined {
  const choice = problem === null ? undefined : PROBLEM_CHOICES[problem];
  return choice === undefined
    ? undefined
    : TRAY_IDS.find((id) => views[id].fixes.includes(choice));
}

/** Opens the tray that can solve the problem a recording halts on. */
export function useRemedyTray(
  trays: () => Trays,
  views: () => TrayViews,
  state: () => Pick<Recorder, "phase" | "problem">
): void {
  watch(
    [() => state().phase, () => state().problem] as const,
    ([phase, problem], [lastPhase]) => {
      const remedy = remedyTray(views(), problem);
      const hasRecordingHalted =
        PHASE_TRAITS[lastPhase].isUnderway &&
        (phase === "idle" || phase === "paused");
      if (hasRecordingHalted && remedy !== undefined) {
        trays().show(remedy);
      }
    }
  );
}

interface TrayButtonProps {
  id: TrayId;
  trays: Trays;
  view: TrayView;
}

// Shows the tray's current choice.
export const TrayButton = view<TrayButtonProps>(
  "TrayButton",
  { id: null, trays: null, view: null },
  (props) => {
    const toggle = () => {
      const { id, trays } = props;
      if (trays.isOpen && trays.tray === id) {
        trays.close();
      } else {
        trays.show(id);
      }
    };
    return () => {
      const { id, trays } = props;
      const { icon, isBusy, label, name } = props.view;
      const isOpen = trays.isOpen && trays.tray === id;
      return (
        <button
          aria-busy={isBusy}
          aria-label={isBusy ? name : `${name}: ${label}`}
          class="dt-voice-picker"
          disabled={isBusy}
          id={trays.ids[id]}
          onClick={toggle}
          title={name}
          type="button"
          {...popoverTrigger(isOpen, trays.popupId)}
        >
          {icon()}
          <span
            class={{
              "dt-voice-picker-label": true,
              "dt-voice-shimmer": isBusy,
            }}
          >
            {isBusy ? name : label}
          </span>
          <ChevronDownIcon />
        </button>
      );
    };
  }
);

interface ComposerTraysProps {
  /** In the composer row, before the dock and orb, so they can follow the tray's top in CSS: an anchor must come first. */
  host: HTMLElement | null;
  trays: Trays;
  views: TrayViews;
}

function useTrayGlide(
  tray: () => TrayId,
  pane: () => HTMLElement | null
): void {
  watch(tray, async () => {
    const leaving = pane();
    const sheet = leaving?.closest<HTMLElement>(".dt-voice-dock-sheet");
    if (leaving && sheet) {
      const enterNext = leaveTray(sheet, leaving);
      await nextTick();
      enterNext();
    }
  });
}

export const ComposerTrays = view<ComposerTraysProps>(
  "ComposerTrays",
  { host: null, trays: null, views: null },
  (props, { slots }) => {
    const controls = shallowRef<HTMLElement | null>(null);
    const pane = shallowRef<HTMLElement | null>(null);
    useTrayGlide(
      () => props.trays.tray,
      () => pane.value
    );
    const triggerOf = () => {
      const { ids, tray } = props.trays;
      const buttons = controls.value?.querySelectorAll("button") ?? [];
      return [...buttons].find(({ id }) => id === ids[tray]) ?? null;
    };
    return () => {
      const { host, trays, views } = props;
      const { body, name } = views[trays.tray];
      return (
        <>
          <div
            class="dt-voice-composer-controls"
            data-tray-open={trays.isOpen}
            ref={controls}
          >
            {slots.default?.()}
          </div>
          <Popover
            anchor={() => controls.value}
            hasPopups
            host={host}
            isOpen={trays.isOpen}
            label={name}
            onClose={trays.close}
            placing={TRAY_PLACING}
            popupClass="dt-voice-dock-sheet"
            popupId={trays.popupId}
            positionerClass="dt-voice-dock-reach"
            trigger={triggerOf}
          >
            <div class="dt-voice-tray dt-voice-dock-tray">
              <div key={trays.tray} ref={pane}>
                {body()}
              </div>
            </div>
          </Popover>
        </>
      );
    };
  }
);
