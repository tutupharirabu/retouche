import { type ComputedRef, computed, nextTick, shallowRef } from "vue";
import { z } from "zod";

import type { OverrideInstance } from "./overrides/scan-overrides";
import type { Lens } from "./panel/property-lenses";
import { type Picked, pickOf } from "./selection";
import {
  type StoredPreference,
  useStoredPreference,
} from "./shell/stored-preference";
import { type PanelOpening, useStoredOpen } from "./surface/use-stored-open";

export type PanelMove = "push" | "pop" | "step" | "lens";

export const VOICE_SPOTS = ["session", "history"] as const;

export type VoiceSpot = (typeof VOICE_SPOTS)[number];

export interface LayerNavigation {
  back: () => void;
  close: () => void;
  element: Element | null;
  filterProperty: (lens: Lens | null) => void;
  follow: (picked: Picked) => void;
  inspectElement: (element: Element) => void;
  isOpen: boolean;
  isVoice: boolean;
  isRestored: boolean;
  lastMove: PanelMove | null;
  open: (options: { resume: boolean }) => void;
  openVoice: () => void;
  picked: Picked | null;
  showOverrides: () => void;
  showVoiceSpot: (spot: VoiceSpot) => void;
  placeId: string | null;
  propertyFilter: Lens | null;
  select: (instance: OverrideInstance, instances: OverrideInstance[]) => void;
  step: (instance: OverrideInstance, instances: OverrideInstance[]) => void;
  voiceSpot: VoiceSpot | null;
}

interface Place {
  element: Element | null;
  picked: Picked | null;
  voiceSpot: VoiceSpot | null;
}

const OVERVIEW: Place = { element: null, picked: null, voiceSpot: null };
const VOICE_SESSION: Place = {
  element: null,
  picked: null,
  voiceSpot: "session",
};

type PanelView = "review" | "session";

const STORED_VIEW: StoredPreference<PanelView> = {
  fallback: "review",
  key: "tiksara-view",
  kind: "session",
  schema: z.enum(["review", "session"]),
};

function revealAfter(instance: OverrideInstance, commit: () => void): void {
  commit();
  void nextTick(() => {
    instance.node?.scrollIntoView({ block: "nearest" });
  });
}

type PlaceNavigation = Pick<
  LayerNavigation,
  | "back"
  | "element"
  | "filterProperty"
  | "follow"
  | "isVoice"
  | "lastMove"
  | "picked"
  | "placeId"
  | "propertyFilter"
  | "step"
  | "voiceSpot"
>;

interface PlaceState {
  inspect: (next: Place, move: PanelMove | null) => void;
  move: (next: Place, move: PanelMove | null) => void;
  navigation: ComputedRef<PlaceNavigation>;
  place: ComputedRef<Place>;
}

function placeIdOf(place: Place, inspection: number): string | null {
  if (place.element !== null || place.picked !== null) {
    return `inspect-${inspection}`;
  }
  return place.voiceSpot === null ? null : `voice-${place.voiceSpot}`;
}

function isVoiceNested(place: Place): boolean {
  return place.voiceSpot !== null && place.voiceSpot !== "session";
}

// The place, with whether it is the session kept across reloads.
interface StoredPlace {
  goTo: (next: Place) => void;
  place: ComputedRef<Place>;
}

function useStoredPlace(isVoiceOffered: () => boolean): StoredPlace {
  const view = useStoredPreference(STORED_VIEW);
  const stored = shallowRef<Place>(
    view.value === "session" ? VOICE_SESSION : OVERVIEW
  );
  // With voice turned off, nothing on screen leads out of a kept session.
  const isStranded = computed(
    () => stored.value.voiceSpot !== null && !isVoiceOffered()
  );
  const goTo = (next: Place) => {
    stored.value = next;
    view.value = next.voiceSpot === null ? "review" : "session";
  };
  const place = computed(() => (isStranded.value ? OVERVIEW : stored.value));
  return { goTo, place };
}

function revealStep(
  instance: OverrideInstance,
  instances: OverrideInstance[],
  move: (next: Place, nextMove: PanelMove | null) => void
): void {
  revealAfter(instance, () => {
    move(
      { element: null, picked: pickOf(instance, instances), voiceSpot: null },
      "step"
    );
  });
}

function usePlace(isVoiceOffered: () => boolean): PlaceState {
  const { goTo, place } = useStoredPlace(isVoiceOffered);
  const inspection = shallowRef(0);
  const lastMove = shallowRef<PanelMove | null>(null);
  const propertyFilter = shallowRef<Lens | null>(null);
  const move = (next: Place, nextMove: PanelMove | null) => {
    goTo(next);
    lastMove.value = nextMove;
  };
  const inspect = (next: Place, nextMove: PanelMove | null) => {
    move(next, nextMove);
    inspection.value += 1;
  };
  const back = () => {
    move(isVoiceNested(place.value) ? VOICE_SESSION : OVERVIEW, "pop");
  };
  const follow = (picked: Picked) => {
    move({ element: null, picked, voiceSpot: null }, lastMove.value);
  };
  const filterProperty = (lens: Lens | null) => {
    propertyFilter.value = lens;
    lastMove.value = "lens";
  };
  const step = (instance: OverrideInstance, instances: OverrideInstance[]) => {
    revealStep(instance, instances, move);
  };
  const navigation = computed<PlaceNavigation>(() => {
    const current = place.value;
    return {
      back,
      element: current.element,
      filterProperty,
      follow,
      isVoice: current.voiceSpot !== null,
      lastMove: lastMove.value,
      picked: current.picked,
      placeId: placeIdOf(current, inspection.value),
      propertyFilter: propertyFilter.value,
      step,
      voiceSpot: current.voiceSpot,
    };
  });
  return { inspect, move, navigation, place };
}

type LayerActions = Pick<
  LayerNavigation,
  | "inspectElement"
  | "open"
  | "openVoice"
  | "showOverrides"
  | "showVoiceSpot"
  | "select"
>;

function layerActions(
  opening: ComputedRef<PanelOpening>,
  place: ComputedRef<Place>,
  placeOps: Pick<PlaceState, "inspect" | "move">
): LayerActions {
  const { inspect, move } = placeOps;
  const show = (next: Place) => {
    const current = opening.value;
    inspect(next, current.isOpen ? "push" : null);
    current.open();
  };
  return {
    inspectElement: (element) => {
      show({ element, picked: null, voiceSpot: null });
    },
    open: ({ resume }) => {
      opening.value.open();
      move(resume ? place.value : OVERVIEW, null);
    },
    openVoice: () => {
      show(VOICE_SESSION);
    },
    showOverrides: () => {
      move(OVERVIEW, "pop");
    },
    showVoiceSpot: (spot) => {
      inspect(
        { element: null, picked: null, voiceSpot: spot },
        spot === "session" ? "pop" : "push"
      );
    },
    select: (instance, instances) => {
      revealAfter(instance, () => {
        show({
          element: null,
          picked: pickOf(instance, instances),
          voiceSpot: null,
        });
      });
    },
  };
}

export function useLayerNavigation(
  isVoiceOffered: () => boolean
): ComputedRef<LayerNavigation> {
  const opening = useStoredOpen();
  const { inspect, move, navigation, place } = usePlace(isVoiceOffered);
  const actions = layerActions(opening, place, { inspect, move });
  return computed<LayerNavigation>(() => ({
    ...navigation.value,
    ...actions,
    close: opening.value.close,
    isOpen: opening.value.isOpen,
    isRestored: opening.value.isRestored,
  }));
}
