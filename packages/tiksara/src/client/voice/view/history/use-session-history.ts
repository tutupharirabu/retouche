import { computed, type ComputedRef, shallowRef } from "vue";

import {
  ENDPOINTS,
  type VoiceHistoryRequest,
  voiceHistorySchema,
} from "../../../../protocol";
import { callDevRoute } from "../../../route/dev-route";
import { afterRender } from "../../../view/after-render";
import type { HistoryState, SessionShelf } from "./session-history";

async function fetchHistory(): Promise<HistoryState> {
  try {
    const { sessions } = await callDevRoute({
      endpoint: ENDPOINTS.voiceHistory,
      schema: voiceHistorySchema,
    });
    return { kind: "ready", sessions };
  } catch {
    return { kind: "failed" };
  }
}

export function useSessionHistory(): ComputedRef<SessionShelf> {
  const state = shallowRef<HistoryState>({ kind: "loading" });
  const reload = async () => {
    // A list that failed has nothing to keep on screen, so its retry shows as one.
    if (state.value.kind === "failed") {
      state.value = { kind: "loading" };
    }
    state.value = await fetchHistory();
  };
  const remove = async (id: string) => {
    try {
      const { sessions } = await callDevRoute({
        body: { delete: id } satisfies VoiceHistoryRequest,
        endpoint: ENDPOINTS.voiceHistory,
        schema: voiceHistorySchema,
      });
      state.value = { kind: "ready", sessions };
      return true;
    } catch {
      return false;
    }
  };
  afterRender(
    () => [],
    () => {
      let isCurrent = true;
      const load = async () => {
        const next = await fetchHistory();
        if (isCurrent) {
          state.value = next;
        }
      };
      void load();
      return () => {
        isCurrent = false;
      };
    }
  );
  return computed<SessionShelf>(() => ({ reload, remove, state: state.value }));
}
