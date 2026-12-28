import { z } from "zod";

import { useStoredPreference } from "../../shell/stored-preference";
import { view } from "../../view/view";

export const CONTEXT_NAME = "Context for your agent";

const FOLLOW_CONTEXT = {
  fallback: "",
  key: "tiksara-follow-context",
  kind: "local",
  schema: z.string(),
} as const;

export function useFollowContext() {
  return useStoredPreference<string>(FOLLOW_CONTEXT);
}

interface FollowContextProps {
  context: string;
  setContext: (context: string) => void;
}

export const FollowContext = view<FollowContextProps>(
  "FollowContext",
  { context: null, setContext: null },
  (props) => () => {
    const { context, setContext } = props;
    return (
      <textarea
        aria-label={CONTEXT_NAME}
        class="dt-voice-follow-context"
        onInput={(event) => {
          if (event.target instanceof HTMLTextAreaElement) {
            setContext(event.target.value);
          }
        }}
        placeholder="Optional: what your agent should also do with each card"
        rows={2}
        value={context}
      />
    );
  }
);
