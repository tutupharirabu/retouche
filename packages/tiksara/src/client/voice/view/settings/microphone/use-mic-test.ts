import { computed, shallowRef, type ComputedRef } from "vue";

import { afterRender } from "../../../../view/after-render";
import { type MicMeter, openMeteredMic } from "../../../record/mic-level";
import type { CaptureProblem } from "../../../voice";

interface Microphone {
  id: string;
  label: string;
}

interface MicrophoneList {
  isAllowed: boolean;
  microphones: Microphone[];
}

interface Opened {
  meter: MicMeter | null;
  problem: CaptureProblem | null;
}

export interface MicTest extends MicrophoneList, Opened {}

const SYSTEM_IDS = {
  communications: true,
  default: true,
} satisfies Record<string, true>;
/* Chromium appends the USB vendor and product ids to a device's name: "ZV-1 (054c:0de4)". */
const USB_IDS_SUFFIX = /\s+\([\da-f]{4}:[\da-f]{4}\)$/iu;
const UNLISTED: MicrophoneList = { isAllowed: false, microphones: [] };
const CLOSED: Opened = { meter: null, problem: null };

async function listMicrophones(): Promise<MicrophoneList> {
  if (!("mediaDevices" in navigator)) {
    return UNLISTED;
  }
  const devices = await navigator.mediaDevices.enumerateDevices();
  const inputs = devices.filter(({ kind }) => kind === "audioinput");
  return {
    isAllowed: inputs.some(({ label }) => label !== ""),
    microphones: inputs
      .filter(
        ({ deviceId, label }) =>
          label !== "" && !Object.hasOwn(SYSTEM_IDS, deviceId)
      )
      .map(({ deviceId, label }) => ({
        id: deviceId,
        label: label.replace(USB_IDS_SUFFIX, ""),
      })),
  };
}

type ListSetter = (list: MicrophoneList) => void;

function useMicrophoneList() {
  const list = shallowRef<MicrophoneList | null>(null);
  const setList = (next: MicrophoneList) => {
    list.value = next;
  };
  const relist = async () => {
    setList(await listMicrophones());
  };
  afterRender(
    () => [],
    () => {
      void relist();
      if (!("mediaDevices" in navigator)) {
        return;
      }
      const devices = navigator.mediaDevices;
      const onChange = () => {
        void relist();
      };
      devices.addEventListener("devicechange", onChange);
      return () => {
        devices.removeEventListener("devicechange", onChange);
      };
    }
  );
  return { list, setList };
}

function useOpenedMic(options: {
  isTesting: () => boolean;
  microphone: () => string | null;
  onListed: ListSetter;
}) {
  const opened = shallowRef<Opened>(CLOSED);
  afterRender(
    () => [options.isTesting(), options.microphone()],
    ([isTesting, microphone]) => {
      if (!isTesting) {
        return;
      }
      let isCurrent = true;
      let meter: MicMeter | null = null;
      const open = async () => {
        const opening = await openMeteredMic(microphone, () => {
          opened.value = { meter: null, problem: "mic-missing" };
        });
        if (opening.kind === "open") {
          meter = opening.meter;
        }
        const listed = await listMicrophones();
        if (!isCurrent) {
          meter?.close();
          return;
        }
        options.onListed(listed);
        opened.value =
          opening.kind === "open"
            ? { meter: opening.meter, problem: null }
            : { meter: null, problem: opening.problem };
      };
      void open();
      return () => {
        isCurrent = false;
        meter?.close();
        opened.value = CLOSED;
      };
    }
  );
  return opened;
}

export function useMicTest(
  microphone: () => string | null,
  isAsked: () => boolean
): ComputedRef<MicTest | null> {
  const { list, setList } = useMicrophoneList();
  const isTesting = computed(() => {
    const current = list.value;
    return current !== null && (current.isAllowed || isAsked());
  });
  const opened = useOpenedMic({
    isTesting: () => isTesting.value,
    microphone,
    onListed: setList,
  });
  return computed(() => {
    const current = list.value;
    return current === null ? null : { ...current, ...opened.value };
  });
}
