import { type ComputedRef, computed, shallowRef } from "vue";

import { ENDPOINTS } from "../../../../../protocol";
import {
  type AgentSetting,
  type AgentSettings,
  agentSettingsSchema,
} from "../../../../../voice/analysis-wire";
import { callDevRoute, DevRouteError } from "../../../../route/dev-route";
import { afterRender } from "../../../../view/after-render";

interface AgentSettingsState {
  fields: AgentSetting[] | null;
  isSettled: boolean;
  problem: string | null;
}

interface SettingsKey {
  agent: string;
  model: string | undefined;
}

interface Answers {
  latest: SettingsKey & { settings: AgentSettings };
  ready: { agent: string; settings: AgentSetting[] } | null;
}

const UNREACHABLE = "The dev server didn’t answer with this agent’s settings.";

async function fetchSettings(
  { agent, model }: SettingsKey,
  signal: AbortSignal
): Promise<AgentSettings> {
  try {
    return await callDevRoute({
      endpoint: ENDPOINTS.voiceAgent,
      schema: agentSettingsSchema,
      search: new URLSearchParams(
        model === undefined ? { agent } : { agent, model }
      ),
      signal,
    });
  } catch (error) {
    return {
      error: error instanceof DevRouteError ? error.message : UNREACHABLE,
      kind: "failed",
    };
  }
}

function problemOf(settings: AgentSettings): string | null {
  if (settings.kind === "signed-out") {
    return settings.message;
  }
  return settings.kind === "failed" ? settings.error : null;
}

function loadedAnswers(
  previous: Answers | null,
  key: SettingsKey,
  settings: AgentSettings
): Answers {
  return {
    latest: { ...key, settings },
    ready:
      settings.kind === "ready"
        ? { agent: key.agent, settings: settings.settings }
        : (previous?.ready ?? null),
  };
}

function stateOf(
  answers: Answers | null,
  agent: string,
  model: string | undefined
): AgentSettingsState {
  const latest = answers?.latest;
  const ready = answers?.ready;
  const current =
    latest?.agent === agent && latest.model === model ? latest.settings : null;
  return {
    fields: ready?.agent === agent ? ready.settings : null,
    isSettled: current?.kind === "ready",
    problem: current === null ? null : problemOf(current),
  };
}

export function useAgentSettings(
  agent: () => string,
  model: () => string | undefined
): ComputedRef<AgentSettingsState> {
  const answers = shallowRef<Answers | null>(null);
  afterRender(
    () => [agent(), model()],
    ([agentValue, modelValue]) => {
      const aborter = new AbortController();
      const load = async () => {
        const settings = await fetchSettings(
          { agent: agentValue, model: modelValue },
          aborter.signal
        );
        if (!aborter.signal.aborted) {
          answers.value = loadedAnswers(
            answers.value,
            { agent: agentValue, model: modelValue },
            settings
          );
        }
      };
      void load();
      return () => {
        aborter.abort();
      };
    }
  );
  return computed(() => stateOf(answers.value, agent(), model()));
}
