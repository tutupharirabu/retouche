import { type ComputedRef, computed, shallowRef } from "vue";

import { ENDPOINTS, releaseSchema } from "../../protocol";
import { callDevRoute } from "../route/dev-route";
import { afterRender } from "../view/after-render";

export function useNewerRelease(
  isRouteReady: () => boolean
): ComputedRef<string | null> {
  const update = shallowRef<string | null>(null);

  afterRender(
    () => [isRouteReady()],
    ([ready]) => {
      if (!ready) {
        return;
      }
      const aborter = new AbortController();
      const check = async () => {
        // A route that can't answer leaves the release unknown, shown as no update.
        const release = await callDevRoute({
          endpoint: ENDPOINTS.release,
          schema: releaseSchema,
          signal: aborter.signal,
        }).catch(() => null);
        if (release !== null && !aborter.signal.aborted) {
          update.value = release.update;
        }
      };
      void check();
      return () => {
        aborter.abort();
      };
    }
  );

  return computed(() => update.value);
}
