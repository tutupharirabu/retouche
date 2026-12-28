import { computed, type ComputedRef, shallowRef } from "vue";

import { afterRender } from "../../view/after-render";
import {
  type OverrideInstance,
  type ScanOptions,
  scanOverrides,
} from "../scan-overrides";
import { onPageCommits } from "./page-commits";

function isSameInstance(a: OverrideInstance, b: OverrideInstance): boolean {
  return (
    a.revision === b.revision &&
    a.site === b.site &&
    a.node === b.node &&
    a.overrides.length === b.overrides.length &&
    a.overrides.every(({ label }, index) => label === b.overrides[index]?.label)
  );
}

function keepUnchanged(
  published: OverrideInstance[],
  scanned: OverrideInstance[]
): OverrideInstance[] {
  const byId = new Map(published.map((instance) => [instance.id, instance]));
  return scanned.map((instance) => {
    const kept = byId.get(instance.id);
    return kept && isSameInstance(instance, kept) ? kept : instance;
  });
}

function sameInstances(a: OverrideInstance[], b: OverrideInstance[]): boolean {
  return (
    a.length === b.length && a.every((instance, index) => instance === b[index])
  );
}

export function useOverrideScan(
  options: () => {
    isPaused: boolean;
    scan: ScanOptions | null;
  }
): ComputedRef<OverrideInstance[]> {
  const instances = shallowRef<OverrideInstance[]>([]);
  let published: OverrideInstance[] = [];

  afterRender(
    (): readonly [boolean, ScanOptions | null] => {
      const { isPaused, scan } = options();
      return [isPaused, scan];
    },
    ([isPaused, scan]) => {
      if (!scan || isPaused) {
        return;
      }
      const rescan = () => {
        const next = keepUnchanged(published, scanOverrides(scan));
        if (!sameInstances(published, next)) {
          published = next;
          instances.value = next;
        }
      };
      rescan();
      return onPageCommits(rescan);
    }
  );

  return computed(() => (options().scan ? instances.value : []));
}
