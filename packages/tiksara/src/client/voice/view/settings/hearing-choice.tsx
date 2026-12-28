import { shallowRef, useId, type VNodeChild } from "vue";

import type { ListedTranscriber } from "../../../../protocol";
import { afterRender } from "../../../view/after-render";
import { view } from "../../../view/view";
import type { SpeechHearing, Voice } from "../../voice";
import { ArmedButton } from "./choice";
import { BROWSER_NAME, LanguageSelect } from "./language-select";
import {
  localModelsAbout,
  localOption,
  missingModel,
  ModelDownloads,
} from "./local/local-model";
import { MicrophoneChoice } from "./microphone/microphone-choice";
import { SelectField } from "./select/select-field";
import type { SelectOption } from "./select/select-options";
import {
  CONFIRM_FORGET_NAME,
  FORGET_KEY_NAME,
  KeyReason,
  TranscriberKey,
} from "./transcriber-key";

export const SPEECH_TO_TEXT_NAME = "Speech to text";
export const DEVICE_NAME = "On this device";

const SPEECH_NAMES: Record<SpeechHearing, string> = {
  browser: BROWSER_NAME,
  device: DEVICE_NAME,
};

function keyHint(
  transcriber: ListedTranscriber
): (() => VNodeChild) | undefined {
  if (transcriber.source !== "env") {
    return undefined;
  }
  const { keyEnv } = transcriber;
  return () => (
    <>
      Key from <code>{keyEnv}</code>
    </>
  );
}

// Saving or forgetting a key takes away the control that had the focus.
function useFocusOnKeyChange() {
  const chosen = shallowRef<HTMLElement | null>(null);
  const changes = shallowRef(0);
  afterRender(
    () => [changes.value],
    ([count]) => {
      if (count > 0) {
        chosen.value?.focus({ preventScroll: true });
      }
    }
  );
  return {
    chosenRef: (element: HTMLElement) => {
      chosen.value = element;
    },
    onKeyChange: () => {
      changes.value += 1;
    },
  };
}

const NO_LISTENING_LABEL = "None";

export function listeningLabel(voice: Voice): string {
  const { hearings, preferences, transcribers } = voice;
  const { hearing } = preferences;
  if (hearing !== "transcriber") {
    return hearings.includes(hearing)
      ? SPEECH_NAMES[hearing]
      : NO_LISTENING_LABEL;
  }
  const chosen = transcribers.find(({ id }) => id === preferences.transcriber);
  return chosen?.name ?? NO_LISTENING_LABEL;
}

type OnReason = (reason: string | null) => void;

function transcriberOption(
  transcriber: ListedTranscriber,
  voice: Voice,
  onReason: OnReason
): SelectOption {
  if (transcriber.source === "local") {
    return localOption(transcriber, voice, onReason);
  }
  const hint = keyHint(transcriber);
  const option: SelectOption = {
    label: transcriber.name,
    value: transcriber.id,
  };
  return hint === undefined ? option : { ...option, hint };
}

function optionsOf(voice: Voice, onReason: OnReason): SelectOption[] {
  return [
    ...voice.hearings.map((each) => ({
      label: SPEECH_NAMES[each],
      value: each,
    })),
    ...voice.transcribers.map((each) =>
      transcriberOption(each, voice, onReason)
    ),
  ];
}

function pick(voice: Voice, value: string): void {
  const { actions, hearings } = voice;
  const missing = missingModel(voice, value);
  if (missing !== undefined) {
    actions.downloadModel(missing.id);
    return;
  }
  const speech = hearings.find((each) => each === value);
  actions.setPreferences(
    speech === undefined
      ? { hearing: "transcriber", transcriber: value }
      : { hearing: speech }
  );
}

// The way to listen in use, when the select offers it; a saved one this browser can't use shows none.
function chosenValue(voice: Voice, options: SelectOption[]): string | null {
  const { hearing, transcriber } = voice.preferences;
  const chosen = hearing === "transcriber" ? transcriber : hearing;
  return options.find(({ value }) => value === chosen)?.value ?? null;
}

function chosenTranscriber(voice: Voice): ListedTranscriber | undefined {
  const { preferences, transcribers } = voice;
  return preferences.hearing === "transcriber"
    ? transcribers.find(({ id }) => id === preferences.transcriber)
    : undefined;
}

interface ChosenExtrasProps {
  onForgotten: () => void;
  onReason: OnReason;
  voice: Voice;
}

// What only the chosen way to listen offers: the language it hears, or forgetting its key.
const ChosenExtras = view<ChosenExtrasProps>(
  "ChosenExtras",
  { onForgotten: null, onReason: null, voice: null },
  (props) => () => {
    const { actions, hearings, preferences } = props.voice;
    if (hearings.some((each) => each === preferences.hearing)) {
      return (
        <LanguageSelect
          language={preferences.language}
          onPick={(language) => {
            actions.setPreferences({ language });
          }}
        />
      );
    }
    const chosen = chosenTranscriber(props.voice);
    if (chosen?.source !== "saved") {
      return null;
    }
    return (
      <ArmedButton
        class="dt-voice-link dt-voice-add-key"
        confirmName={CONFIRM_FORGET_NAME}
        onConfirm={() => {
          void (async () => {
            const reason = await actions.forgetKey(chosen.id);
            props.onReason(reason);
            if (reason === null) {
              props.onForgotten();
            }
          })();
        }}
      >
        {FORGET_KEY_NAME}
      </ArmedButton>
    );
  }
);

export const ListeningOptions = view<{ voice: Voice }>(
  "ListeningOptions",
  { voice: null },
  (props) => {
    const reasonId = useId();
    const reason = shallowRef<string | null>(null);
    const { chosenRef, onKeyChange } = useFocusOnKeyChange();
    const setReason = (next: string | null) => {
      reason.value = next;
    };
    return () => {
      const { voice } = props;
      const options = optionsOf(voice, setReason);
      return (
        <div class="dt-voice-listening">
          <MicrophoneChoice voice={voice} />
          {options.length > 0 && (
            <SelectField
              about={localModelsAbout(voice)}
              name={SPEECH_TO_TEXT_NAME}
              onPick={(value) => {
                pick(voice, value);
              }}
              options={options}
              triggerRef={chosenRef}
              value={chosenValue(voice, options)}
            />
          )}
          <ChosenExtras
            onForgotten={onKeyChange}
            onReason={setReason}
            voice={voice}
          />
          <ModelDownloads voice={voice} />
          <TranscriberKey onSaved={onKeyChange} voice={voice} />
          {reason.value !== null && (
            <KeyReason id={reasonId} reason={reason.value} />
          )}
        </div>
      );
    };
  }
);
