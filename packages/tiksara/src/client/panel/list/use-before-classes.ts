import { computed, type ComputedRef, shallowRef } from "vue";

import type { CallSite } from "../../overrides/call-sites";
import type { OverrideInstance } from "../../overrides/scan-overrides";
import { measureBeforeClasses } from "../../overrides/strip/strip-override";
import { afterRender } from "../../view/after-render";

const PANEL_MORPH_MS = 300;

const measured = new WeakMap<OverrideInstance, string[] | null>();

export type BeforeClasses = ReadonlyMap<OverrideInstance, string[] | null>;

function measuredOf(sites: CallSite[]): BeforeClasses {
  return new Map(
    sites.flatMap(({ lead }) => {
      const classes = measured.get(lead);
      return classes === undefined ? [] : [[lead, classes] as const];
    })
  );
}

export function useBeforeClasses(
  sites: () => CallSite[],
  isShown: () => boolean
): ComputedRef<BeforeClasses> {
  const known = shallowRef(measuredOf(sites()));
  let shownSince: number | null = null;
  afterRender(
    () => [isShown(), known.value, sites()] as const,
    ([shown, currentKnown]) => {
      if (!shown) {
        shownSince = null;
        return;
      }
      const since = shownSince ?? performance.now();
      shownSince = since;
      if (sites().every(({ lead }) => currentKnown.has(lead))) {
        return;
      }
      const timer = window.setTimeout(
        () => {
          const pending = sites()
            .map(({ lead }) => lead)
            .filter((lead) => !measured.has(lead));
          for (const [lead, classes] of measureBeforeClasses(pending)) {
            measured.set(lead, classes);
          }
          known.value = measuredOf(sites());
        },
        Math.max(0, since + PANEL_MORPH_MS - performance.now())
      );
      return () => {
        window.clearTimeout(timer);
      };
    }
  );
  return computed(() => known.value);
}
