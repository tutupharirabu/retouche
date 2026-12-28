import { computed, shallowRef, type Ref } from "vue";

import { afterRender } from "../view/after-render";
import { probeDevRoute, type RouteProbe } from "./dev-route";

export type DevRouteState = { kind: "checking" } | RouteProbe;

export type RefreshRoute = () => Promise<void>;

// How long the page leaves an agent that was still answering when the dev server listed them.
const LISTING_MS = 2000;

// A check that fails once the route answered keeps it, so shown code stays.
function settled(current: DevRouteState, probed: RouteProbe): DevRouteState {
  const hasFailed = probed.kind === "missing" || probed.kind === "refused";
  return current.kind === "ready" && hasFailed ? current : probed;
}

export function useDevRoute(
  isVoiceOn: () => boolean
): readonly [Readonly<Ref<DevRouteState>>, RefreshRoute] {
  const route = shallowRef<DevRouteState>({ kind: "checking" });
  let turns = 0;
  const isListing = computed(
    () => route.value.kind === "ready" && route.value.status.isListing
  );

  // A dev server that restarts can answer an old check after a newer one.
  const refresh: RefreshRoute = async () => {
    const turn = turns + 1;
    turns = turn;
    const probed = await probeDevRoute(isVoiceOn());
    if (turn === turns) {
      route.value = settled(route.value, probed);
    }
  };

  const check = () => {
    void refresh();
  };

  afterRender(
    () => [isVoiceOn()],
    () => {
      check();
      window.addEventListener("focus", check);
      return () => {
        turns += 1;
        window.removeEventListener("focus", check);
      };
    }
  );

  afterRender(
    () => [isListing.value, isVoiceOn()],
    ([listing]) => {
      if (!listing) {
        return;
      }
      const again = window.setInterval(() => {
        void refresh();
      }, LISTING_MS);
      return () => {
        window.clearInterval(again);
      };
    }
  );

  return [route, refresh];
}
