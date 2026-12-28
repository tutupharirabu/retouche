import type {
  AgentChoices,
  AgentSettingCategory,
} from "../../../../../../protocol";
import {
  type AgentSetting,
  type AgentSettingOption,
  pickedOption,
} from "../../../../../../voice/analysis-wire";
import { view } from "../../../../../view/view";
import { described } from "../../choice";
import { SelectField } from "../../select/select-field";
import type { SelectOption } from "../../select/select-options";
import { modelIdentity } from "./model-name";
import { ProviderLogo } from "./provider-logo";
import { levelDepth, ThinkingBrain, ThinkingRamp } from "./thinking-level";

interface ModelFieldProps {
  agentId: string;
  choices: AgentChoices;
  isSettled: boolean;
  model: AgentSetting;
  onPick: (category: AgentSettingCategory, value: string) => void;
  thinking: AgentSetting | undefined;
}

// Ids differing only by a date read as the same name: those show their id to tell them apart.
function sharedNames(names: string[]): Set<string> {
  return new Set(names.filter((name, index) => names.indexOf(name) !== index));
}

function modelOptions(
  options: AgentSettingOption[],
  agentId: string
): SelectOption[] {
  const named = options.map((option) => ({
    ...modelIdentity(option.value, option.name, agentId),
    option,
  }));
  const shared = sharedNames(named.map(({ name }) => name));
  return named.map(({ lab, name, option: { description, value } }) => {
    const hint = shared.has(name) ? value : description;
    const option = {
      icon: () => <ProviderLogo lab={lab} />,
      label: name,
      value,
    };
    return hint === null ? option : { ...option, hint: () => hint };
  });
}

function levelsOf(thinking: AgentSetting) {
  return thinking.options.map(({ name, value }) => ({ label: name, value }));
}

const PickedLevel = view<{ choices: AgentChoices; thinking: AgentSetting }>(
  "PickedLevel",
  { choices: null, thinking: null },
  (props) => () => {
    const { choices, thinking } = props;
    const picked = pickedOption(thinking, choices);
    return picked === undefined ? null : (
      <span class="dt-model-level">
        <ThinkingBrain depth={levelDepth(levelsOf(thinking), picked.value)} />
        {picked.name}
      </span>
    );
  }
);

export const ModelField = view<ModelFieldProps>(
  "ModelField",
  {
    agentId: null,
    choices: null,
    isSettled: null,
    model: null,
    onPick: null,
    thinking: null,
  },
  (props) => () => {
    const { agentId, choices, isSettled, model, onPick, thinking } = props;
    const picked = pickedOption(model, choices);
    const footer =
      thinking === undefined
        ? undefined
        : () => (
            <ThinkingRamp
              isDisabled={!isSettled}
              label={thinking.name}
              levels={levelsOf(thinking)}
              onPick={(value) => {
                onPick("thought_level", value);
              }}
              value={pickedOption(thinking, choices)?.value}
            />
          );
    const trail =
      thinking === undefined
        ? undefined
        : () => <PickedLevel choices={choices} thinking={thinking} />;
    return (
      <SelectField
        about={described(picked?.description)}
        footer={footer}
        name={model.name}
        onPick={(value) => {
          onPick("model", value);
        }}
        options={modelOptions(model.options, agentId)}
        trail={trail}
        value={picked?.value ?? null}
      />
    );
  }
);
