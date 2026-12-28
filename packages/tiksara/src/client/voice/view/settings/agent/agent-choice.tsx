import { useId } from "vue";

import { BUILT_IN_AGENTS, type ListedAgent } from "../../../../../protocol";
import { AlertIcon } from "../../../../shell/icons";
import { view } from "../../../../view/view";
import { useReviewCopy } from "../../../feedback/copy/use-review-copy";
import type { Voice } from "../../../voice";
import { SelectField } from "../select/select-field";
import type { SelectOption } from "../select/select-options";
import { WritingOptions } from "../writing-options";
import { CatalogButton } from "./agent-catalog";
import { AgentSettingFields } from "./agent-settings";

export const AGENT_NAME = "Written by";
export const AGENT_SELECT_NAME = "Agent";

const ENDPOINT_HINT = "Sends what you say and the screenshots to its API";

const BUILT_IN_LIST = new Intl.ListFormat("en", {
  type: "disjunction",
}).format(BUILT_IN_AGENTS.map(({ name }) => name));

interface AgentChoiceProps {
  agents: ListedAgent[];
  voice: Voice;
}

export const NoAgentHelp = view<Record<string, never>>(
  "NoAgentHelp",
  {},
  () => () => (
    <p class="dt-voice-hint">
      Install {BUILT_IN_LIST}, or add one to <code>voice.agents</code>.
    </p>
  )
);

const NoAgent = view<{ voice: Voice }>("NoAgent", { voice: null }, (props) => {
  const id = useId();
  const copier = useReviewCopy(() => props.voice);
  return () => {
    const { catalog } = props.voice;
    return (
      <div aria-labelledby={id} class="dt-voice-choice" role="group">
        <span class="dt-voice-field">
          <span class="dt-voice-choice-label" id={id}>
            {AGENT_SELECT_NAME}
          </span>
          <span class="dt-voice-field-end">
            {catalog.length > 0 && (
              <CatalogButton copier={copier.value} entries={catalog} />
            )}
            <span>None found</span>
          </span>
        </span>
        <NoAgentHelp />
      </div>
    );
  };
});

function agentOption(agent: ListedAgent): SelectOption {
  const option = { label: agent.name, value: agent.id };
  if (agent.state === "signed-out") {
    return { ...option, hint: () => "Not signed in" };
  }
  return agent.kind === "endpoint"
    ? { ...option, hint: () => ENDPOINT_HINT }
    : option;
}

export const SignInReason = view<{ agent: ListedAgent }>(
  "SignInReason",
  { agent: null },
  (props) => () => (
    <p class="dt-voice-reason">
      <AlertIcon />
      <span>
        Run <code>{props.agent.id}</code> in a terminal and sign in.
      </span>
    </p>
  )
);

const AgentExtras = view<{ chosen: ListedAgent; voice: Voice }>(
  "AgentExtras",
  { chosen: null, voice: null },
  (props) => () => {
    const { chosen, voice } = props;
    if (chosen.state === "signed-out") {
      return <SignInReason agent={chosen} />;
    }
    const all = voice.preferences.agentSettings;
    return chosen.hasSettings ? (
      <AgentSettingFields
        agent={chosen}
        choices={all[chosen.id] ?? {}}
        onChoose={(choices) => {
          voice.actions.setPreferences({
            agentSettings: { ...all, [chosen.id]: choices },
          });
        }}
      />
    ) : null;
  }
);

export const AgentChoice = view<AgentChoiceProps>(
  "AgentChoice",
  { agents: null, voice: null },
  (props) => {
    const copier = useReviewCopy(() => props.voice);
    return () => {
      const { agents, voice } = props;
      if (agents.length === 0) {
        return <NoAgent voice={voice} />;
      }
      const { catalog } = voice;
      const chosen = agents.find(({ id }) => id === voice.preferences.agent);
      const hasCommand = agents.some(({ kind }) => kind !== "endpoint");
      return (
        <div class="dt-voice-choice">
          <SelectField
            about={
              hasCommand
                ? () =>
                    "Agents on this computer run read-only, with your account."
                : null
            }
            aside={
              catalog.length > 0
                ? () => (
                    <CatalogButton copier={copier.value} entries={catalog} />
                  )
                : undefined
            }
            name={AGENT_SELECT_NAME}
            onPick={(agent) => {
              voice.actions.setPreferences({ agent });
            }}
            options={agents.map(agentOption)}
            value={chosen?.id ?? null}
          />
          {chosen && <AgentExtras chosen={chosen} voice={voice} />}
          <WritingOptions voice={voice} />
        </div>
      );
    };
  }
);
