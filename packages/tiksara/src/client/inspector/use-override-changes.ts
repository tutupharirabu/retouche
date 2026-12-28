import { computed, type ComputedRef, shallowRef, watchEffect } from "vue";

import { type PropertyChange, propertyChanges } from "../../rules/class-diff";
import type { OverrideInstance } from "../overrides/scan-overrides";
import {
  measureOverride,
  type OverrideMeasurement,
} from "../overrides/strip/strip-override";
import { readSheetGroups } from "../stylesheets/sheet-groups";

interface OverrideChanges {
  changes: PropertyChange[];
  measurement: OverrideMeasurement | null;
}

interface MeasuredInstance {
  instance: OverrideInstance;
  measurement: OverrideMeasurement;
}

export function useOverrideChanges(
  instance: () => OverrideInstance,
  isShown: () => boolean
): ComputedRef<OverrideChanges> {
  const measured = shallowRef<MeasuredInstance | null>(null);

  watchEffect((onCleanup) => {
    if (!isShown() || measured.value?.instance === instance()) {
      return;
    }
    const target = instance();
    const timer = window.setTimeout(() => {
      measured.value = {
        instance: target,
        measurement: measureOverride(target),
      };
    }, 0);
    onCleanup(() => {
      window.clearTimeout(timer);
    });
  });

  return computed<OverrideChanges>(() => {
    const measurement = measured.value?.measurement ?? null;
    const changes = propertyChanges({
      componentClasses: measurement?.beforeClasses ?? [],
      overrides: instance().overrides,
      sheetGroups: readSheetGroups(),
    });
    return { changes, measurement };
  });
}
