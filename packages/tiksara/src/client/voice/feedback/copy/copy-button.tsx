import { AlertIcon, CheckIcon, CopyIcon } from "../../../shell/icons";
import { view } from "../../../view/view";
import type { Copier, CopyRequest } from "./use-copier";

export const COPY_NAME = "Copy";
export const COPY_ALL_NAME = "Copy all";

const COPY_FACES = { copied: "Copied", failed: "Copy failed" } as const;

export const CopyButton = view<{
  copier: Copier;
  label: string;
  request: Omit<CopyRequest, "anchor">;
  variant?: "icon" | "primary" | "floating" | undefined;
}>(
  "CopyButton",
  { copier: null, label: null, request: null, variant: null },
  (props) => () => {
    const { copier, label, request, variant } = props;
    const state = copier.stateOf(request.key);
    const face = state === "working" ? null : state;
    const isIcon = variant === "icon";
    const words = (text: string) => (isIcon ? null : text);
    const name = face === null ? label : COPY_FACES[face];
    return (
      <button
        aria-busy={state === "working"}
        aria-label={isIcon ? name : undefined}
        class="dt-copy dt-voice-copy"
        data-variant={variant}
        onClick={(event: MouseEvent) => {
          const { currentTarget } = event;
          if (currentTarget instanceof Element) {
            void copier.copy({ ...request, anchor: currentTarget });
          }
        }}
        title={isIcon ? label : undefined}
        type="button"
      >
        <span aria-hidden={face !== null}>
          <CopyIcon />
          {words(label)}
        </span>
        <span aria-hidden={face !== "failed"} data-failed="true">
          <AlertIcon />
          {words(COPY_FACES.failed)}
        </span>
        <span aria-hidden={face !== "copied"}>
          <CheckIcon />
          {words(COPY_FACES.copied)}
        </span>
      </button>
    );
  }
);
