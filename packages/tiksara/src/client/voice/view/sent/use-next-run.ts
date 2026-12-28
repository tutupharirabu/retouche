import { computed, shallowRef, type ComputedRef, type ShallowRef } from "vue";

import type { VoiceAnalysisPreview } from "../../../../protocol";
import { glideIn } from "../../../motion/height-glide";
import { afterRender } from "../../../view/after-render";
import type { Voice } from "../../voice";

export type NextRunAnswer =
  | { error: string; kind: "failed" }
  | { kind: "ready"; preview: VoiceAnalysisPreview };

interface NextRun {
  answer: NextRunAnswer | null;
  isBusy: boolean;
  ref: ShallowRef<HTMLElement | null>;
  retry: () => void;
}

function contentOf({ preferences, session }: Voice): string {
  if (session === null) {
    return "";
  }
  const { analysis, id, moments, passages, shots } = session;
  return [
    id,
    passages.length,
    moments.length,
    shots.length,
    analysis.runs.length,
    analysis.at,
    preferences.images,
  ].join(":");
}

async function answerOf(
  preview: Voice["actions"]["preview"],
  images: number
): Promise<NextRunAnswer> {
  try {
    return { kind: "ready", preview: await preview(images) };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "The dev route didn’t answer.";
    return { error: message, kind: "failed" };
  }
}

export function useNextRun(voice: () => Voice): ComputedRef<NextRun> {
  const ref = shallowRef<HTMLElement | null>(null);
  const attempt = shallowRef(0);
  const request = computed(() => `${contentOf(voice())}#${attempt.value}`);
  const answered = shallowRef<{
    answer: NextRunAnswer;
    request: string;
  } | null>(null);

  afterRender(
    () => {
      const current = voice();
      return [
        current.preferences.images,
        current.actions.preview,
        request.value,
      ] as const;
    },
    ([images, preview, current]) => {
      let isCurrent = true;
      const load = async () => {
        const answer = await answerOf(preview, images);
        if (isCurrent) {
          await glideIn(ref, () => {
            answered.value = { answer, request: current };
          });
        }
      };
      void load();
      return () => {
        isCurrent = false;
      };
    }
  );

  const retry = () => {
    // The button leaves with the error, and Escape closes the tray only from inside it.
    ref.value?.focus({ preventScroll: true });
    attempt.value += 1;
  };

  return computed(() => {
    const latest = answered.value;
    return {
      answer: latest?.answer ?? null,
      isBusy: latest?.request !== request.value,
      ref,
      retry,
    };
  });
}
