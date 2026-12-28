import { shallowRef } from "vue";

import { AlertIcon, TrashIcon } from "../../../shell/icons";
import { view } from "../../../view/view";

export const KEEP_NAME = "Keep";

type DeleteStep = "confirming" | "deleting" | "failed" | "idle";

const DeleteFailed = view<Record<string, never>>(
  "DeleteFailed",
  {},
  () => () => (
    <span class="dt-voice-reason" role="alert">
      <AlertIcon />
      <span>Tiksara couldn’t delete this session. Try again.</span>
    </span>
  )
);

interface KeepButtonProps {
  onKeep: () => void;
}

const KeepButton = view<KeepButtonProps>(
  "KeepButton",
  { onKeep: null },
  (props) => () => (
    <button class="dt-btn" onClick={props.onKeep} type="button">
      <span>{KEEP_NAME}</span>
    </button>
  )
);

interface DeleteControlProps {
  /** Tells whether it went. */
  onDelete: () => Promise<boolean>;
}

// The second press names what is about to go.
export const DeleteControl = view<DeleteControlProps>(
  "DeleteControl",
  { onDelete: null },
  (props) => {
    const deleteName = "Delete session";
    const step = shallowRef<DeleteStep>("idle");
    const deleteRef = shallowRef<HTMLButtonElement | null>(null);
    const discard = async () => {
      if (step.value !== "deleting") {
        step.value = "deleting";
        step.value = (await props.onDelete()) ? "idle" : "failed";
      }
    };
    return () => {
      const isAsking = step.value !== "idle";
      return (
        <span class="dt-voice-past-delete" data-asking={isAsking}>
          <button
            aria-busy={step.value === "deleting"}
            aria-label={isAsking ? undefined : deleteName}
            class={isAsking ? "dt-btn" : "icon-btn"}
            data-variant={isAsking ? "danger" : undefined}
            onClick={
              isAsking
                ? discard
                : () => {
                    step.value = "confirming";
                  }
            }
            ref={deleteRef}
            title={isAsking ? undefined : deleteName}
            type="button"
          >
            {isAsking ? <span>Delete this session</span> : <TrashIcon />}
          </button>
          {/* Once the delete is on its way, there is nothing left to keep. */}
          {isAsking && step.value !== "deleting" && (
            <KeepButton
              onKeep={() => {
                step.value = "idle";
                deleteRef.value?.focus();
              }}
            />
          )}
          {step.value === "failed" && <DeleteFailed />}
        </span>
      );
    };
  }
);
