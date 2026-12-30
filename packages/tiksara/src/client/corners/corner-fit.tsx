import type { VNodeChild } from "vue";

import type { CodeMarks } from "../code/source-reading";
import { SiteCode } from "../inspector/code-section";
import { ConfigEntry } from "../inspector/config/config-entry";
import {
  type InstanceSites,
  type SiteState,
  useInstanceSites,
} from "../inspector/use-instance-sites";
import type { SourceRequest } from "../route/dev-route";
import type { DevRouteState } from "../route/use-dev-route";
import { CallSiteIcon, ComponentIcon, ConfigIcon } from "../shell/icons";
import { PromptButton } from "../shell/prompt-button";
import { view } from "../view/view";
import {
  type CornerFacts,
  cornerAllowEntryOf,
  cornerAllowPrompt,
  cornerFixPrompt,
} from "./corner-prompts";
import { FitDrawing } from "./fit-drawing";
import { type CornerFinding, cornerFindingOf } from "./measure/measure-corners";

const RADIUS_TOKEN =
  /(?:^|:)!?(?:rounded(?:-|!|$)|\[border(?:-[a-z]+)*-radius:)/;

function requestOf(site: SiteState): SourceRequest | null {
  return site.kind === "found" ? site.request : null;
}

function radiusMarks(element: Element): CodeMarks {
  return {
    change: "added",
    scope: "element",
    tokens: [...element.classList].filter((token) => RADIUS_TOKEN.test(token)),
  };
}

interface CodeStepProps {
  element: Element;
  icon: () => VNodeChild;
  label: string;
  route: DevRouteState;
  site: SiteState;
}

const CodeStep = view<CodeStepProps>(
  "CodeStep",
  { element: null, icon: null, label: null, route: null, site: null },
  (props, { slots }) =>
    () => (
      <li class="dt-trace-step" data-change="added">
        <h3 class="dt-section-title">
          {props.icon()}
          {props.label}
        </h3>
        <SiteCode
          marks={radiusMarks(props.element)}
          route={props.route}
          site={props.site}
        />
        {slots.default?.()}
      </li>
    )
);

const FixButton = view<{ facts: CornerFacts }>(
  "FixButton",
  { facts: null },
  (props) => () => (
    <PromptButton
      text={cornerFixPrompt(props.facts)}
      title="Copy a prompt for your agent: make this corner follow from the container it sits in"
    >
      Fit the container’s corner
    </PromptButton>
  )
);

interface AllowStepProps {
  component: string;
  facts: CornerFacts;
  route: DevRouteState;
}

const AllowStep = view<AllowStepProps>(
  "AllowStep",
  { component: null, facts: null, route: null },
  (props) => () => (
    <li class="dt-trace-step" data-change="added">
      <h3 class="dt-section-title">
        <ConfigIcon />
        Config
      </h3>
      <ConfigEntry
        entry={cornerAllowEntryOf(props.component)}
        route={props.route}
      />
      <PromptButton
        text={cornerAllowPrompt(props.facts, props.component)}
        title={`Copy a prompt for your agent: let every <${props.component}> keep corners that don't fit their container`}
      >
        Allow on every {props.component}
      </PromptButton>
    </li>
  )
);

interface CornerFitBodyProps {
  components: readonly string[];
  finding: CornerFinding;
  route: DevRouteState;
  sites: InstanceSites;
}

const CornerFitBody = view<CornerFitBodyProps>(
  "CornerFitBody",
  { components: null, finding: null, route: null, sites: null },
  (props) => {
    const container = useInstanceSites(
      () => props.finding.outer,
      () => props.components
    );
    return () => {
      const facts: CornerFacts = {
        containerSite: requestOf(container.value.component),
        finding: props.finding,
        site: requestOf(props.sites.component),
      };
      return (
        <section aria-label="Corner fit" class="dt-section">
          <h3 class="dt-section-title">Corner</h3>
          <FitDrawing finding={props.finding} />
          <ol class="dt-trace">
            <CodeStep
              element={props.finding.element}
              icon={() => <CallSiteIcon />}
              label="Call site"
              route={props.route}
              site={props.sites.callSite}
            />
            <CodeStep
              element={props.finding.outer}
              icon={() => <ComponentIcon />}
              label="Container"
              route={props.route}
              site={container.value.component}
            >
              <FixButton facts={facts} />
            </CodeStep>
            {props.finding.component !== null && (
              <AllowStep
                component={props.finding.component}
                facts={facts}
                route={props.route}
              />
            )}
          </ol>
        </section>
      );
    };
  }
);

interface CornerFitProps {
  components: readonly string[];
  element: Element;
  route: DevRouteState;
  sites: InstanceSites;
}

export const CornerFit = view<CornerFitProps>(
  "CornerFit",
  { components: null, element: null, route: null, sites: null },
  (props) => () => {
    const finding = cornerFindingOf(props.element);
    return finding ? (
      <CornerFitBody
        components={props.components}
        finding={finding}
        route={props.route}
        sites={props.sites}
      />
    ) : null;
  }
);
