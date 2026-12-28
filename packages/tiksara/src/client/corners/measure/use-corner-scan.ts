import { computed, type ComputedRef, shallowRef } from "vue";

import type { CompiledConfig } from "../../../rules/find-overrides";
import { onPageCommits } from "../../overrides/commits/page-commits";
import { afterRender } from "../../view/after-render";
import { type CornerFinding, measureCorners } from "./measure-corners";

function isSameFinding(a: CornerFinding, b: CornerFinding): boolean {
  return (
    a.element === b.element &&
    a.outer === b.outer &&
    a.misfit.corner === b.misfit.corner &&
    a.misfit.radius === b.misfit.radius &&
    a.misfit.wanted.x === b.misfit.wanted.x &&
    a.misfit.wanted.y === b.misfit.wanted.y
  );
}

function sameFindings(a: CornerFinding[], b: CornerFinding[]): boolean {
  return (
    a.length === b.length &&
    a.every((finding, index) => {
      const other = b[index];
      return other !== undefined && isSameFinding(finding, other);
    })
  );
}

export function useCornerScan(
  options: () => {
    config: CompiledConfig | null;
    isPaused: boolean;
  }
): ComputedRef<CornerFinding[]> {
  const findings = shallowRef<CornerFinding[]>([]);
  let published: CornerFinding[] = [];

  afterRender(
    () => {
      const { config, isPaused } = options();
      return [config, isPaused] as const;
    },
    ([config, isPaused]) => {
      if (!config || isPaused) {
        return;
      }
      const rescan = () => {
        const next = measureCorners(config);
        if (!sameFindings(published, next)) {
          published = next;
          findings.value = next;
        }
      };
      rescan();
      return onPageCommits(rescan);
    }
  );

  return computed(() => (options().config ? findings.value : []));
}
