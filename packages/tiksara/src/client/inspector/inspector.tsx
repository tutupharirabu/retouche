import { type VNodeChild, useId } from "vue";

import { presence } from "../motion/presence";
import type { OverrideInstance } from "../overrides/scan-overrides";
import { canStripOverride } from "../overrides/strip/strip-override";
import { instanceTag } from "../panel/element-names";
import type { DevRouteState } from "../route/use-dev-route";
import { InfoTip } from "../shell/info-tip";
import { attached } from "../view/attached";
import { view } from "../view/view";
import type { OverrideFacts } from "./agent-prompts";
import { CodeSection } from "./code-section";
import { HoldToCompare } from "./hold-to-compare";
import { PropertyDiff } from "./property-diff";
import { useInstanceSites } from "./use-instance-sites";
import { useOverrideChanges } from "./use-override-changes";

// Where Hold to compare would sit, a tip says why it is missing and how to get it.
const MeasureTip = view<Record<string, never>>("MeasureTip", {}, () => {
  const tipId = useId();
  return () => (
    <InfoTip about="measuring" id={tipId}>
      This component&apos;s own values cannot be measured in the browser.
    </InfoTip>
  );
});

export const RenderCount = view<{ renders: number }>(
  "RenderCount",
  { renders: null },
  (props) => () => {
    const { renders } = props;
    if (renders < 2) {
      return null;
    }
    return (
      <span class="dt-chip" title={`This tag renders ${renders} elements`}>
        <span aria-hidden="true">×{renders}</span>
        <span class="dt-sr-only"> {renders} elements</span>
      </span>
    );
  }
);

interface InspectorHeadProps {
  action: () => VNodeChild;
  number: number | undefined;
  renders: number;
  tag: string;
}

const InspectorHead = view<InspectorHeadProps>(
  "InspectorHead",
  { action: null, number: null, renders: null, tag: null },
  (props) => () => {
    const { action, number, renders, tag } = props;
    return (
      <header class="dt-inspector-head">
        <span class="dt-num">{number}</span>
        <h2 tabindex={-1}>{tag}</h2>
        <RenderCount renders={renders} />
        {action()}
      </header>
    );
  }
);

interface InspectorProps {
  components: readonly string[];
  instance: OverrideInstance;
  isHolding: boolean;
  isOpen: boolean;
  number: number | undefined;
  onHoldChange: (isHolding: boolean) => void;
  renders: number;
  route: DevRouteState;
}

export const Inspector = view<InspectorProps>(
  "Inspector",
  {
    components: null,
    instance: null,
    isHolding: null,
    isOpen: null,
    number: null,
    onHoldChange: null,
    renders: null,
    route: null,
  },
  (props) => {
    const overrideChanges = useOverrideChanges(
      () => props.instance,
      () => props.isOpen
    );
    const sites = useInstanceSites(
      () => props.instance,
      () => props.components
    );
    return () => {
      const { changes, measurement } = overrideChanges.value;
      const currentSites = sites.value;
      const facts: OverrideFacts = {
        callSite:
          currentSites.callSite.kind === "found"
            ? currentSites.callSite.request
            : null,
        changes,
        instance: props.instance,
        measurement,
      };
      return (
        <div class="dt-inspector" {...attached(presence)}>
          <InspectorHead
            action={() =>
              canStripOverride(props.instance) ? (
                <HoldToCompare
                  instance={props.instance}
                  onHoldChange={props.onHoldChange}
                />
              ) : (
                <MeasureTip />
              )
            }
            number={props.number}
            renders={props.renders}
            tag={instanceTag(props.instance)}
          />
          <PropertyDiff changes={changes} measurement={measurement} />
          <CodeSection
            facts={facts}
            isHolding={props.isHolding}
            route={props.route}
            sites={currentSites}
          />
        </div>
      );
    };
  }
);
