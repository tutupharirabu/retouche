import { computed, shallowRef, type ComputedRef } from "vue";

import type { ListedTranscriber } from "../../protocol";
import { afterRender } from "../view/after-render";
import {
  canRecognizeOnDevice,
  type DeviceAvailability,
  deviceAvailability,
  recognitionClass,
} from "./record/speech/speech-recognition";
import {
  type CaptureProblem,
  SPEECH_HEARINGS,
  type SpeechHearing,
  type VoiceListeningOffer,
  type VoicePreferences,
} from "./voice";

interface DeviceCheck {
  availability: DeviceAvailability;
  language: string;
}

type Listening = Pick<VoicePreferences, "hearing" | "transcriber">;

interface ListeningChoice {
  // The failure the chosen way of listening would meet, known before recording.
  blocker: CaptureProblem | null;
  listening: Listening | null;
  offer: VoiceListeningOffer;
}

function useDeviceAvailability(
  language: () => string,
  isShown: () => boolean
): ComputedRef<DeviceAvailability | null> {
  const check = shallowRef<DeviceCheck | null>(null);

  afterRender(
    () => [isShown(), language()],
    ([shown, searched]) => {
      if (!shown) {
        return;
      }
      let isCurrent = true;
      const probe = async () => {
        const availability = await deviceAvailability(searched);
        if (isCurrent) {
          check.value = { availability, language: searched };
        }
      };
      void probe();
      return () => {
        isCurrent = false;
      };
    }
  );

  return computed(() => {
    const current = check.value;
    return current?.language === language() ? current.availability : null;
  });
}

function canRecordSpeech(): boolean {
  return (
    "MediaRecorder" in globalThis &&
    "AudioWorkletNode" in globalThis &&
    "mediaDevices" in navigator
  );
}

function canListenThrough(transcriber: ListedTranscriber): boolean {
  return transcriber.source !== "local" || transcriber.state === "ready";
}

function fallback(
  offered: Record<SpeechHearing, boolean>,
  transcribers: readonly ListedTranscriber[]
): Listening | null {
  const speech = SPEECH_HEARINGS.find((each) => offered[each]);
  if (speech !== undefined) {
    return { hearing: speech, transcriber: null };
  }
  const chosenHere = transcribers.find(
    (each) => each.source !== "env" && canListenThrough(each)
  );
  return chosenHere === undefined
    ? null
    : { hearing: "transcriber", transcriber: chosenHere.id };
}

function blockerOf(
  listening: Listening | null,
  device: DeviceAvailability | null
): CaptureProblem | null {
  if (listening === null) {
    return "unsupported";
  }
  const isDeviceLacking =
    listening.hearing === "device" && device === "unavailable";
  return isDeviceLacking ? "speech-pack" : null;
}

export function useListening(
  options: () => {
    isShown: boolean;
    stored: Listening & { language: string };
    /** Those of the route, or null before it answered. */
    transcribers: readonly ListedTranscriber[] | null;
  }
): ComputedRef<ListeningChoice> {
  const device = useDeviceAvailability(
    () => options().stored.language,
    () => options().isShown
  );
  return computed(() => {
    const { stored, transcribers: known } = options();
    const canRecord = canRecordSpeech();
    const transcribers = canRecord ? (known ?? []) : [];
    const possible: Record<SpeechHearing, boolean> = {
      browser: recognitionClass() !== null,
      device: canRecognizeOnDevice(),
    };
    const deviceNow = device.value;
    const offered = {
      ...possible,
      device:
        possible.device && deviceNow !== null && deviceNow !== "unavailable",
    };
    const isStoredPossible =
      stored.hearing === "transcriber"
        ? canRecord &&
          (known === null ||
            transcribers.some(
              (each) => each.id === stored.transcriber && canListenThrough(each)
            ))
        : possible[stored.hearing];
    const listening = isStoredPossible
      ? { hearing: stored.hearing, transcriber: stored.transcriber }
      : fallback(offered, transcribers);
    const hearings = SPEECH_HEARINGS.filter(
      (each) => offered[each] || (each === listening?.hearing && possible[each])
    );
    return {
      blocker: blockerOf(listening, deviceNow),
      listening,
      offer: { canAddKey: canRecord && known !== null, hearings, transcribers },
    };
  });
}
