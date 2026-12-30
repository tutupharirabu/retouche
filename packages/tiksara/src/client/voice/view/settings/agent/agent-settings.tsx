import type {
  AgentChoices,
  AgentSettingCategory,
  ListedAgent,
} from "../../../../../protocol";
import {
  type AgentSetting,
  pickedOption,
} from "../../../../../voice/analysis-wire";
import { AlertIcon } from "../../../../shell/icons";
import { view } from "../../../../view/view";
import { described } from "../choice";
import { SelectField } from "../select/select-field";
import { ModelField } from "./model/model-field";
import { useAgentSettings } from "./use-agent-settings";

type OnPick = (category: AgentSettingCategory, value: string) => void;

interface SettingSelectProps {
  choices: AgentChoices;
  isSettled: boolean;
  onPick: OnPick;
  setting: AgentSetting;
}

const SettingSelect = view<SettingSelectProps>(
  "SettingSelect",
  { choices: null, isSettled: null, onPick: null, setting: null },
  (props) => () => {
    const { choices, isSettled, onPick, setting } = props;
    const picked = pickedOption(setting, choices);
    return (
      <SelectField
        about={described(picked?.description)}
        isDisabled={!isSettled}
        name={setting.name}
        onPick={(value) => {
          onPick(setting.category, value);
        }}
        options={setting.options.map(({ name, value }) => ({
          label: name,
          value,
        }))}
        value={picked?.value ?? ""}
      />
    );
  }
);

export const Reason = view<{ text: string }>(
  "Reason",
  { text: null },
  (props) => () => (
    <p class="dt-voice-reason">
      <AlertIcon />
      <span>{props.text}</span>
    </p>
  )
);

interface SettingFieldsProps {
  agentId: string;
  choices: AgentChoices;
  fields: AgentSetting[];
  isSettled: boolean;
  onPick: OnPick;
}

const SettingFields = view<SettingFieldsProps>(
  "SettingFields",
  {
    agentId: null,
    choices: null,
    fields: null,
    isSettled: null,
    onPick: null,
  },
  (props) => () => {
    const { agentId, choices, fields, isSettled, onPick } = props;
    const model = fields.find(({ category }) => category === "model");
    const thinking = fields.find(
      ({ category }) => category === "thought_level"
    );
    // Without a model, the thinking level keeps a select of its own.
    const rest = fields.filter(
      (setting) =>
        setting !== model && (model === undefined || setting !== thinking)
    );
    return (
      <>
        {model !== undefined && (
          <ModelField
            agentId={agentId}
            choices={choices}
            isSettled={isSettled}
            model={model}
            onPick={onPick}
            thinking={thinking}
          />
        )}
        {rest.map((setting) => (
          <SettingSelect
            choices={choices}
            isSettled={isSettled}
            key={setting.id}
            onPick={onPick}
            setting={setting}
          />
        ))}
      </>
    );
  }
);

// Writing cards and editing code keep their own choices, so the caller owns them.
export const AgentSettingFields = view<{
  agent: ListedAgent;
  choices: AgentChoices;
  onChoose: (next: AgentChoices) => void;
}>(
  "AgentSettingFields",
  { agent: null, choices: null, onChoose: null },
  (props) => {
    const settings = useAgentSettings(
      () => props.agent.id,
      () => props.choices.model
    );
    return () => {
      const { fields, isSettled, problem } = settings.value;
      const { agent, choices, onChoose } = props;
      if (fields === null && problem === null) {
        return (
          <p class="dt-voice-note dt-voice-agent-pending">
            Asking {agent.name} for its models…
          </p>
        );
      }
      return (
        <>
          {fields !== null && (
            <SettingFields
              agentId={agent.id}
              choices={choices}
              fields={fields}
              isSettled={isSettled}
              onPick={(category, value) => {
                onChoose({ ...choices, [category]: value });
              }}
            />
          )}
          {problem !== null && <Reason text={problem} />}
        </>
      );
    };
  }
);
