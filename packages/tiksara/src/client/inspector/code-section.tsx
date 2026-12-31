import type { VNodeChild } from "vue";

import { CodePanel } from "../code/code-panel";
import type { CodeMarks } from "../code/source-reading";
import { instanceName } from "../panel/element-names";
import { type BrokenRoute, routeFixOf } from "../route/route-fixes";
import type { DevRouteState } from "../route/use-dev-route";
import { CallSiteIcon, ComponentIcon, ConfigIcon } from "../shell/icons";
import { PromptButton } from "../shell/prompt-button";
import { view } from "../view/view";
import {
  allowEntryOf,
  allowPrompt,
  existingTokenPrompt,
  existingVariantPrompt,
  newTokenPrompt,
  newVariantPrompt,
  type OverrideFacts,
} from "./agent-prompts";
import { ConfigEntry } from "./config/config-entry";
import type { InstanceSites, SiteState } from "./use-instance-sites";

interface StepAction {
  label: string;
  prompt: string;
  title: string;
}

interface TraceStep {
  action: StepAction | null;
  body: VNodeChild;
  change: CodeMarks["change"];
  icon: VNodeChild;
  label: string;
}

interface TraceOptions {
  facts: OverrideFacts | null;
  isHolding: boolean;
  route: DevRouteState;
  sites: InstanceSites;
}

function isWithoutRoute(route: DevRouteState): route is BrokenRoute {
  return route.kind !== "ready" && route.kind !== "checking";
}

function readsWithoutRoute({ callSite, component }: InstanceSites): boolean {
  return [callSite, component].some(({ kind }) => kind === "loading");
}

const UNRECORDED = "Vue kept no record of where this is written.";

export const SiteCode = view<{
  marks: CodeMarks;
  route: DevRouteState;
  site: SiteState;
}>("SiteCode", { marks: null, route: null, site: null }, (props) => () => {
  const { marks, route, site } = props;
  if (isWithoutRoute(route)) {
    return null;
  }
  if (site.kind === "loading") {
    return <p class="dt-status">Locating the code...</p>;
  }
  if (site.kind === "missing") {
    return <p class="dt-status">{UNRECORDED}</p>;
  }
  return (
    <CodePanel
      editor={route.kind === "ready" ? route.status.editor : null}
      marks={marks}
      request={site.request}
    />
  );
});

function callSiteAction(facts: OverrideFacts): StepAction {
  return facts.instance.kind === "element"
    ? {
        label: "Use the token as it is",
        prompt: existingTokenPrompt(facts),
        title: `Copy a prompt for your agent: take this override off the <${facts.instance.component}>`,
      }
    : {
        label: "Use an existing variant",
        prompt: existingVariantPrompt(facts),
        title: `Copy a prompt for your agent: replace this override with a variant or prop <${facts.instance.component}> already has`,
      };
}

function callSiteStep(options: TraceOptions): TraceStep {
  const { facts, isHolding, route, sites } = options;
  const marks: CodeMarks = {
    change: isHolding ? "removed" : "added",
    // Without a line to show, the classes themselves point at the place.
    scope:
      sites.callSite.kind === "found" && sites.callSite.request.line === null
        ? "file"
        : "element",
    tokens: (facts?.instance.overrides ?? []).map(({ target }) => {
      if (target.kind === "class") {
        return target.token;
      }
      return target.kind === "prop" ? target.prop : target.property;
    }),
  };
  return {
    action: facts && callSiteAction(facts),
    body: <SiteCode marks={marks} route={route} site={sites.callSite} />,
    change: marks.change,
    icon: <CallSiteIcon />,
    label: facts?.instance.kind === "element" ? "Template" : "Call site",
  };
}

function componentStep(options: TraceOptions): TraceStep {
  const { facts, isHolding, route, sites } = options;
  const marks: CodeMarks = {
    change: isHolding ? "added" : "removed",
    scope: "file",
    tokens: (facts?.changes ?? []).flatMap(({ removed }) => removed),
  };
  return {
    action:
      facts === null
        ? null
        : {
            label: "Add a variant for this style",
            prompt: newVariantPrompt(facts),
            title: `Copy a prompt for your agent: add a variant to <${facts.instance.component}> for this style and use it at the call site`,
          },
    body: <SiteCode marks={marks} route={route} site={sites.component} />,
    change: marks.change,
    icon: <ComponentIcon />,
    label: "Component",
  };
}

function tokenStep(facts: OverrideFacts, isHolding: boolean): TraceStep {
  return {
    action: {
      label: "Add a token for this style",
      prompt: newTokenPrompt(facts),
      title: `Copy a prompt for your agent: add a text token for this style and use it on the <${facts.instance.component}>`,
    },
    body: <p class="dt-status">Set in your theme or stylesheet.</p>,
    change: isHolding ? "added" : "removed",
    icon: <ComponentIcon />,
    label: "Token",
  };
}

function configStep(facts: OverrideFacts, route: DevRouteState): TraceStep {
  const { component } = facts.instance;
  return {
    action: {
      label: `Allow on every ${instanceName(facts.instance)}`,
      prompt: allowPrompt(facts),
      title: `Copy a prompt for your agent: add this entry to tiksara.config.ts so every <${component}> may keep this override`,
    },
    body: <ConfigEntry entry={allowEntryOf(facts.instance)} route={route} />,
    change: "added",
    icon: <ConfigIcon />,
    label: "Config",
  };
}

export const CodeSection = view<TraceOptions>(
  "CodeSection",
  { facts: null, isHolding: null, route: null, sites: null },
  (props) => () => {
    const { facts, isHolding, route, sites } = props;
    const options = { facts, isHolding, route, sites };
    const steps = [
      callSiteStep(options),
      facts?.instance.kind === "element"
        ? tokenStep(facts, isHolding)
        : componentStep(options),
    ];
    if (facts !== null) {
      steps.push(configStep(facts, route));
    }
    const fix =
      isWithoutRoute(route) && !readsWithoutRoute(sites) ? route : null;
    return (
      <section aria-label="Code" class="dt-section">
        {fix && <p class="dt-hint">{routeFixOf(fix)}</p>}
        {(facts !== null || fix === null) && (
          <ol class="dt-trace">
            {steps.map((step) => (
              <li
                class="dt-trace-step"
                data-change={step.change}
                key={step.label}
              >
                <h3 class="dt-section-title">
                  {step.icon}
                  {step.label}
                </h3>
                {step.body}
                {step.action && (
                  <PromptButton
                    text={step.action.prompt}
                    title={step.action.title}
                  >
                    {step.action.label}
                  </PromptButton>
                )}
              </li>
            ))}
          </ol>
        )}
      </section>
    );
  }
);
