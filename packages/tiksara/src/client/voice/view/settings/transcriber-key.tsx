import { type Ref, shallowRef, useId } from "vue";

import {
  TRANSCRIBER_PROVIDER_NAMES,
  TRANSCRIBER_PROVIDERS,
  type TranscriberProvider,
} from "../../../../protocol";
import { AlertIcon } from "../../../shell/icons";
import { InfoTip } from "../../../shell/info-tip";
import { afterRender } from "../../../view/after-render";
import { view } from "../../../view/view";
import type { Voice } from "../../voice";
import { Choice } from "./choice";

export const ADD_KEY_NAME = "Add a speech-to-text key";
export const FORGET_KEY_NAME = "Forget key";
export const CONFIRM_FORGET_NAME = "Confirm forget";
export const KEY_NAME = "API key";
export const PROVIDER_NAME = "Provider";
export const SAVE_KEY_NAME = "Save key";

const KEY_PAGES: Record<TranscriberProvider, string> = {
  groq: "https://console.groq.com/keys",
  mistral: "https://console.mistral.ai/api-keys",
  openai: "https://platform.openai.com/api-keys",
};

const KEY_PLACEHOLDERS: Record<TranscriberProvider, string> = {
  groq: "gsk_…",
  mistral: "mstrl_…",
  openai: "sk-…",
};

const PROVIDER_OPTIONS = TRANSCRIBER_PROVIDERS.map((provider) => ({
  label: TRANSCRIBER_PROVIDER_NAMES[provider],
  value: provider,
}));

type Opening = "asked" | "closed" | "needed" | "returned";

interface KeyDraft {
  key: string;
  provider: TranscriberProvider;
}

interface KeyFieldProps {
  isAsked: boolean;
  onType: (key: string) => void;
  provider: TranscriberProvider;
  reason: string | null;
  value: string;
}

interface KeyFormProps {
  isAsked: boolean;
  onClose: () => void;
  onSaved: () => void;
  voice: Voice;
}

function useFocusWhen(
  isWanted: () => boolean,
  elementRef: Ref<HTMLElement | null>
): void {
  afterRender(
    () => [isWanted()],
    ([isWantedNow]) => {
      if (isWantedNow) {
        elementRef.value?.focus({ preventScroll: true });
      }
    }
  );
}

export const KeyReason = view<{ id: string; reason: string }>(
  "KeyReason",
  { id: null, reason: null },
  (props) => () => (
    <p class="dt-voice-reason" id={props.id} role="alert">
      <AlertIcon />
      <span>{props.reason}</span>
    </p>
  )
);

const KeyHint = view<{
  provider: TranscriberProvider;
  reason: string | null;
  reasonId: string;
}>(
  "KeyHint",
  { provider: null, reason: null, reasonId: null },
  (props) => () => {
    const { provider, reason, reasonId } = props;
    if (reason !== null) {
      return <KeyReason id={reasonId} reason={reason} />;
    }
    return (
      <p class="dt-voice-hint">
        <a href={KEY_PAGES[provider]} rel="noreferrer" target="_blank">
          Get a {TRANSCRIBER_PROVIDER_NAMES[provider]} key
        </a>
      </p>
    );
  }
);

const KeyField = view<KeyFieldProps>(
  "KeyField",
  { isAsked: null, onType: null, provider: null, reason: null, value: null },
  (props) => {
    const keyId = useId();
    const tipId = useId();
    const reasonId = useId();
    const inputRef = shallowRef<HTMLInputElement | null>(null);
    useFocusWhen(() => props.isAsked, inputRef);
    return () => {
      const { onType, provider, reason, value } = props;
      return (
        <>
          <span class="dt-voice-field">
            <span class="dt-voice-choice-head">
              <label for={keyId}>{KEY_NAME}</label>
              <InfoTip about={KEY_NAME} id={tipId}>
                Kept on this computer for every project, never in the repo.
              </InfoTip>
            </span>
            <input
              aria-describedby={
                reason === null ? tipId : `${reasonId} ${tipId}`
              }
              aria-invalid={reason !== null}
              autocomplete="off"
              class="dt-voice-key-input"
              id={keyId}
              onInput={(event) => {
                if (event.target instanceof HTMLInputElement) {
                  onType(event.target.value);
                }
              }}
              placeholder={KEY_PLACEHOLDERS[provider]}
              ref={inputRef}
              required
              spellcheck={false}
              type="password"
              value={value}
            />
          </span>
          <KeyHint provider={provider} reason={reason} reasonId={reasonId} />
        </>
      );
    };
  }
);

const KeyActions = view<{
  isSaving: boolean;
  onCancel: () => void;
  provider: TranscriberProvider;
}>(
  "KeyActions",
  { isSaving: null, onCancel: null, provider: null },
  (props) => () => {
    const { isSaving, onCancel, provider } = props;
    return (
      <div class="dt-voice-key-actions">
        <button
          aria-busy={isSaving}
          class="dt-btn"
          data-variant="primary"
          type="submit"
        >
          <span>
            {isSaving
              ? `Checking with ${TRANSCRIBER_PROVIDER_NAMES[provider]}…`
              : SAVE_KEY_NAME}
          </span>
        </button>
        <button class="dt-btn" onClick={onCancel} type="button">
          <span>Cancel</span>
        </button>
      </div>
    );
  }
);

function useKeyEntry(props: KeyFormProps) {
  const draft = shallowRef<KeyDraft>({
    key: "",
    provider: TRANSCRIBER_PROVIDERS[0],
  });
  const reason = shallowRef<string | null>(null);
  const isSaving = shallowRef(false);
  const edit = (next: Partial<KeyDraft>) => {
    draft.value = { ...draft.value, ...next };
    reason.value = null;
  };
  const submit = async () => {
    if (isSaving.value) {
      return;
    }
    isSaving.value = true;
    const refusal = await props.voice.actions.saveKey(
      draft.value.provider,
      draft.value.key.trim()
    );
    isSaving.value = false;
    reason.value = refusal;
    if (refusal === null) {
      props.onClose();
      props.onSaved();
    }
  };
  return { draft, edit, isSaving, reason, submit };
}

const KeyForm = view<KeyFormProps>(
  "KeyForm",
  { isAsked: null, onClose: null, onSaved: null, voice: null },
  (props) => {
    const { draft, edit, isSaving, reason, submit } = useKeyEntry(props);
    return () => {
      const { isAsked, onClose } = props;
      return (
        <form
          class="dt-voice-key"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <Choice
            about={null}
            name={PROVIDER_NAME}
            onPick={(value) => {
              const provider = TRANSCRIBER_PROVIDERS.find(
                (item) => item === value
              );
              if (provider !== undefined) {
                edit({ provider });
              }
            }}
            options={PROVIDER_OPTIONS}
            value={draft.value.provider}
          />
          <KeyField
            isAsked={isAsked}
            onType={(key) => {
              edit({ key });
            }}
            provider={draft.value.provider}
            reason={reason.value}
            value={draft.value.key}
          />
          <KeyActions
            isSaving={isSaving.value}
            onCancel={onClose}
            provider={draft.value.provider}
          />
        </form>
      );
    };
  }
);

const AddKey = view<{ isReturned: boolean; onAdd: () => void }>(
  "AddKey",
  { isReturned: null, onAdd: null },
  (props) => {
    const buttonRef = shallowRef<HTMLButtonElement | null>(null);
    useFocusWhen(() => props.isReturned, buttonRef);
    return () => (
      <button
        class="dt-voice-link dt-voice-add-key"
        onClick={props.onAdd}
        ref={buttonRef}
        type="button"
      >
        <span>{ADD_KEY_NAME}</span>
      </button>
    );
  }
);

export const TranscriberKey = view<{
  onSaved: () => void;
  voice: Voice;
}>("TranscriberKey", { onSaved: null, voice: null }, (props) => {
  const opening = shallowRef<Opening>(
    props.voice.hearings.length === 0 ? "needed" : "closed"
  );
  return () => {
    const { onSaved, voice } = props;
    const hasKey = voice.transcribers.some(({ source }) => source !== "local");
    if (!voice.canAddKey || hasKey) {
      return null;
    }
    if (opening.value === "closed" || opening.value === "returned") {
      return (
        <AddKey
          isReturned={opening.value === "returned"}
          onAdd={() => {
            opening.value = "asked";
          }}
        />
      );
    }
    return (
      <KeyForm
        isAsked={opening.value === "asked"}
        onClose={() => {
          opening.value = "returned";
        }}
        onSaved={onSaved}
        voice={voice}
      />
    );
  };
});
