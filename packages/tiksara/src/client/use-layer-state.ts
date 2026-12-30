import { type ComputedRef, computed, shallowRef, watch } from "vue";
import { z } from "zod";

import type { CornerFinding } from "./corners/measure/measure-corners";
import { useCornerScan } from "./corners/measure/use-corner-scan";
import { onPageLayoutChange } from "./dots/page-layout";
import { type CallSite, callSitesOf } from "./overrides/call-sites";
import { useOverrideScan } from "./overrides/commits/use-override-scan";
import type { OverrideInstance } from "./overrides/scan-overrides";
import { groupByComponent } from "./panel/list/overrides-list";
import {
  CORNER_LENS,
  changesProperty,
  type Lens,
} from "./panel/property-lenses";
import { type Picker, usePicker } from "./picker/use-picker";
import {
  type Picked,
  pickOf,
  resolveSelection,
  type Selection,
} from "./selection";
import {
  type StoredPreference,
  useStoredPreference,
} from "./shell/stored-preference";
import type { LayerConfig } from "./use-layer-config";
import {
  type LayerNavigation,
  useLayerNavigation,
} from "./use-layer-navigation";
import { useStore } from "./view/use-store";

export interface LayerState {
  areDotsShown: boolean;
  corners: CornerFinding[];
  hovered: OverrideInstance | null;
  instances: OverrideInstance[];
  isHolding: boolean;
  layerConfig: LayerConfig;
  navigation: LayerNavigation;
  picker: Picker;
  pressDot: (instance: OverrideInstance) => void;
  select: (instance: OverrideInstance) => void;
  selectedSite: CallSite | null;
  selection: Selection | null;
  setHovered: (instance: OverrideInstance | null) => void;
  setIsHolding: (isHolding: boolean) => void;
  shown: OverrideInstance[];
  shownCorners: CornerFinding[];
  shownSites: CallSite[];
  siteNumbers: Map<string, number>;
  sites: CallSite[];
  stepBy: (delta: number) => void;
  toggleDots: () => void;
}

const UNLISTED: string[] = [];

const STORED_DOTS: StoredPreference<boolean> = {
  fallback: true,
  key: "tiksara-dots",
  kind: "local",
  schema: z.boolean(),
};

function usePageLayerToggles(rememberDots: boolean | undefined) {
  const areDotsShown = useStoredPreference(STORED_DOTS, rememberDots);
  const toggleDots = () => {
    areDotsShown.value = !areDotsShown.value;
  };
  return { areDotsShown, toggleDots };
}

function useSelection(
  navigation: ComputedRef<LayerNavigation>,
  instances: ComputedRef<OverrideInstance[]>
): ComputedRef<Selection | null> {
  const isElementGone = useStore(onPageLayoutChange, () => {
    const { element } = navigation.value;
    return element !== null && !element.isConnected;
  });
  const resolution = computed(() => {
    const picked = navigation.value.picked;
    return picked ? resolveSelection(picked, instances.value) : null;
  });
  const selection = computed<Selection | null>(() => {
    const current = resolution.value;
    if (current?.kind === "gone" || isElementGone.value) {
      return null;
    }
    return current;
  });
  watch(
    [resolution, isElementGone],
    () => {
      const current = resolution.value;
      if (current?.kind === "gone" || isElementGone.value) {
        navigation.value.back();
        return;
      }
      if (current?.kind === "live") {
        const picked: Picked | null = navigation.value.picked;
        const next = pickOf(current.instance, instances.value);
        if (picked && (next.id !== picked.id || next.key !== picked.key)) {
          navigation.value.follow(next);
        }
      }
    },
    { immediate: true }
  );
  return selection;
}

function siteBeside(
  sites: CallSite[],
  from: CallSite,
  delta: number
): CallSite | undefined {
  return sites[(sites.indexOf(from) + delta + sites.length) % sites.length];
}

function numberSites(sites: CallSite[]): Map<string, number> {
  return new Map(
    groupByComponent(sites)
      .flatMap(([, group]) => group)
      .map((site, index) => [site.key, index + 1])
  );
}

function toggleInspection(
  navigation: LayerNavigation,
  instance: OverrideInstance,
  instances: OverrideInstance[]
): void {
  const { isOpen, picked } = navigation;
  if (isOpen && picked?.id === instance.id) {
    navigation.back();
  } else if (isOpen && picked) {
    navigation.step(instance, instances);
  } else {
    navigation.select(instance, instances);
  }
}

function sitesInLens(sites: CallSite[], lens: Lens | null): CallSite[] {
  if (lens === CORNER_LENS) {
    return [];
  }
  const inLens =
    lens === null
      ? sites
      : sites.filter(({ lead }) => changesProperty(lead, lens));
  return groupByComponent(inLens).flatMap(([, group]) => group);
}

function cornersInLens(
  corners: CornerFinding[],
  lens: Lens | null
): CornerFinding[] {
  return lens === null || lens === CORNER_LENS ? corners : [];
}

function siteHolding(
  sites: CallSite[],
  instance: OverrideInstance | null
): CallSite | null {
  return (
    (instance && sites.find((site) => site.instances.includes(instance))) ??
    null
  );
}

type SiteView = Pick<
  LayerState,
  "selectedSite" | "shown" | "shownSites" | "siteNumbers" | "sites"
>;

function sitesInView(
  instances: OverrideInstance[],
  lens: Lens | null,
  picked: OverrideInstance | null
): SiteView {
  const sites = callSitesOf(instances);
  const shownSites = sitesInLens(sites, lens);
  return {
    selectedSite: siteHolding(sites, picked),
    shown: shownSites.flatMap((site) => site.instances),
    shownSites,
    siteNumbers: numberSites(sites),
    sites,
  };
}

function stepAction(
  navigation: () => LayerNavigation,
  instances: () => OverrideInstance[],
  siteView: () => Pick<LayerState, "selectedSite" | "shownSites">
): LayerState["stepBy"] {
  return (delta) => {
    const { selectedSite, shownSites } = siteView();
    const list = instances();
    if (!(selectedSite && shownSites.includes(selectedSite))) {
      const end = shownSites.at(delta > 0 ? 0 : -1);
      if (end) {
        navigation().select(end.lead, list);
      }
      return;
    }
    const next = siteBeside(shownSites, selectedSite, delta);
    if (next) {
      navigation().step(next.lead, list);
    }
  };
}

function instanceActions(
  navigation: () => LayerNavigation,
  instances: () => OverrideInstance[]
): Pick<LayerState, "pressDot" | "select"> {
  return {
    pressDot: (instance) => {
      toggleInspection(navigation(), instance, instances());
    },
    select: (instance) => {
      navigation().select(instance, instances());
    },
  };
}

interface LayerOptions {
  isVoiceOffered: boolean;
  rememberDotVisibility: boolean | undefined;
}

/** What is on the page, held still while a preview is. */
function useLayerScan(layerConfig: () => LayerConfig) {
  const isHolding = shallowRef(false);
  const instances = useOverrideScan(() => ({
    isPaused: isHolding.value,
    scan: layerConfig().scan,
  }));
  const corners = useCornerScan(() => ({
    config: layerConfig().scan?.config ?? null,
    isPaused: isHolding.value,
  }));
  const setIsHolding = (next: boolean) => {
    isHolding.value = next;
  };
  return { corners, instances, isHolding, setIsHolding };
}

function useSiteView(
  layerConfig: () => LayerConfig,
  navigation: ComputedRef<LayerNavigation>,
  instances: ComputedRef<OverrideInstance[]>
) {
  const resolved = useSelection(navigation, instances);
  return computed(() => {
    const selection = layerConfig().config ? resolved.value : null;
    const picked = selection?.kind === "live" ? selection.instance : null;
    const lens = navigation.value.propertyFilter;
    return { ...sitesInView(instances.value, lens, picked), selection };
  });
}

export function useLayerState(
  layerConfig: () => LayerConfig,
  options: () => LayerOptions
): ComputedRef<LayerState> {
  const navigation = useLayerNavigation(() => options().isVoiceOffered);
  const { areDotsShown, toggleDots } = usePageLayerToggles(
    options().rememberDotVisibility
  );
  const hovered = shallowRef<OverrideInstance | null>(null);
  const setHovered = (instance: OverrideInstance | null) => {
    hovered.value = instance;
  };
  const scan = useLayerScan(layerConfig);
  const { corners, instances, isHolding, setIsHolding } = scan;
  const current = () => navigation.value;
  const listed = () => instances.value;
  const picker = usePicker(
    current,
    listed,
    () => layerConfig().scan?.components ?? UNLISTED
  );
  const siteView = useSiteView(layerConfig, navigation, instances);
  const actions = {
    ...instanceActions(current, listed),
    setHovered,
    setIsHolding,
    stepBy: stepAction(current, listed, () => siteView.value),
    toggleDots,
  };
  return computed(() => ({
    ...actions,
    ...siteView.value,
    areDotsShown: areDotsShown.value,
    corners: corners.value,
    hovered: instances.value.find(({ id }) => id === hovered.value?.id) ?? null,
    instances: instances.value,
    isHolding: isHolding.value,
    layerConfig: layerConfig(),
    navigation: navigation.value,
    picker: picker.value,
    shownCorners: cornersInLens(corners.value, navigation.value.propertyFilter),
  }));
}
