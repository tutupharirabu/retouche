import { computed, shallowRef, type ComputedRef } from "vue";

import type { VoiceStoredShot } from "../../../../protocol";
import { afterRender } from "../../../view/after-render";
import type { Recorder, RecorderActions } from "../../voice";

// What showing a shot takes.
export interface ShotSource extends Pick<Recorder, "session" | "shotUrls"> {
  actions: Pick<RecorderActions, "loadShot">;
}

interface ShotImage {
  // The image could not be read; `retry` asks for it again.
  isLost: boolean;
  retry: () => void;
  url: string | undefined;
}

interface ShownShot extends ShotImage {
  shot: VoiceStoredShot | undefined;
}

// A shot's image, loaded the first time something shows it.
export function useShotImage(
  source: () => Omit<ShotSource, "session">,
  shotId: () => string | null
): ComputedRef<ShotImage> {
  const lost = shallowRef<string | null>(null);
  const url = computed(() => {
    const id = shotId();
    return id === null ? undefined : source().shotUrls.get(id);
  });
  const isLost = computed(() => {
    const id = shotId();
    return id !== null && url.value === undefined && lost.value === id;
  });
  const wanted = computed(() =>
    url.value === undefined && !isLost.value ? shotId() : null
  );

  afterRender(
    () => [source().actions.loadShot, wanted.value],
    ([loadShot, target]) => {
      if (target === null) {
        return;
      }
      let isCurrent = true;
      const load = async () => {
        const loaded = await loadShot(target);
        if (isCurrent && loaded === null) {
          lost.value = target;
        }
      };
      void load();
      return () => {
        isCurrent = false;
      };
    }
  );

  const retry = () => {
    lost.value = null;
  };

  return computed(() => ({
    isLost: isLost.value,
    retry,
    url: url.value,
  }));
}

// The session's shot and its image.
export function useShot(
  source: () => ShotSource,
  shotId: () => string | null
): ComputedRef<ShownShot> {
  const shot = computed(() =>
    source().session?.shots.find(({ id }) => id === shotId())
  );
  const image = useShotImage(source, () => shot.value?.id ?? null);
  return computed(() => ({ ...image.value, shot: shot.value }));
}
