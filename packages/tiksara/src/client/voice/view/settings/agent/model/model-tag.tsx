import { view } from "../../../../../view/view";
import { modelIdentity } from "./model-name";
import { ProviderLogo } from "./provider-logo";

export const ModelTag = view<{ agentId: string; id: string }>(
  "ModelTag",
  { agentId: null, id: null },
  (props) => () => {
    const { lab, name } = modelIdentity(props.id, props.id, props.agentId);
    return (
      <span class="dt-model-tag">
        {lab !== undefined && <ProviderLogo lab={lab} />}
        {name}
      </span>
    );
  }
);
