import { computed, shallowRef, type VNodeChild } from "vue";

import { SourcePath } from "../../code/source-path";
import {
  type CodeMarks,
  ELEMENT_EXCERPT,
  readSource,
  WHOLE_FILE,
} from "../../code/source-reading";
import { SourceView } from "../../code/source-view";
import { glideIn } from "../../motion/height-glide";
import {
  CallSiteIcon,
  CollapseIcon,
  ComponentIcon,
  ExpandIcon,
  PanelIcon,
} from "../../shell/icons";
import { useStore } from "../../view/use-store";
import { view } from "../../view/view";
import {
  type ElementSites,
  locatedSites,
  onSitesLocated,
  type SiteLocation,
} from "./located-sites";

type SiteRole = "callSite" | "component";

interface ShownSite {
  site: SiteLocation | null;
  stepTo: SiteRole | null;
}

interface StepDisplay {
  icon: () => VNodeChild;
  label: string;
}

const UNMARKED: CodeMarks = { change: "added", scope: "element", tokens: [] };
const OTHER_ROLE: Record<SiteRole, SiteRole> = {
  callSite: "component",
  component: "callSite",
};
const STEPS: Record<SiteRole, StepDisplay> = {
  callSite: { icon: () => <CallSiteIcon />, label: "Call site" },
  component: { icon: () => <ComponentIcon />, label: "Component" },
};

const ExpandToggle = view<{
  isExpanded: boolean;
  onToggle: () => void;
}>("ExpandToggle", { isExpanded: null, onToggle: null }, (props) => () => (
  <button
    aria-expanded={props.isExpanded}
    class="dt-expand-pill"
    onClick={props.onToggle}
    type="button"
  >
    {props.isExpanded ? <CollapseIcon /> : <ExpandIcon />}
    <span>{props.isExpanded ? "Collapse" : "Expand"}</span>
  </button>
));

function areApart({ callSite, component }: ElementSites): boolean {
  return (
    Boolean(callSite?.file && component?.file) &&
    (callSite?.path !== component?.path || callSite?.line !== component?.line)
  );
}

function shownSite(options: {
  components: readonly string[];
  isStepped: boolean;
  sites: ElementSites | null;
}): ShownSite {
  const { components, isStepped, sites } = options;
  if (!sites) {
    return { site: null, stepTo: null };
  }
  const opening: SiteRole = components.includes(sites.componentName ?? "")
    ? "callSite"
    : "component";
  if (areApart(sites)) {
    const role = isStepped ? OTHER_ROLE[opening] : opening;
    return { site: sites[role], stepTo: OTHER_ROLE[role] };
  }
  const order = [sites[opening], sites[OTHER_ROLE[opening]]];
  const site = order.find((located) => located?.file) ?? order.find(Boolean);
  return { site: site ?? null, stepTo: null };
}

const SiteStep = view<{
  onStep: () => void;
  to: SiteRole;
}>("SiteStep", { onStep: null, to: null }, (props) => () => {
  const { icon, label } = STEPS[props.to];
  return (
    <button class="dt-site-step" onClick={props.onStep} type="button">
      {icon()}
      <span>{label}</span>
    </button>
  );
});

const CodeHead = view<{
  onInspect: () => void;
  onStep: () => void;
  shown: ShownSite;
  subject: string;
}>(
  "CodeHead",
  { onInspect: null, onStep: null, shown: null, subject: null },
  (props) => () => {
    const { site, stepTo } = props.shown;
    return (
      <div class="dt-element-code-head">
        <strong>{props.subject}</strong>
        {site && <SourcePath line={site.line} path={site.path} />}
        {stepTo !== null && <SiteStep onStep={props.onStep} to={stepTo} />}
        <button
          aria-label="Inspect in the panel"
          class="icon-btn"
          onClick={props.onInspect}
          title="Inspect in the panel (⇧ Click)"
          type="button"
        >
          <PanelIcon />
        </button>
      </div>
    );
  }
);

function useCodeView() {
  const sectionRef = shallowRef<HTMLElement | null>(null);
  const isExpanded = shallowRef(false);
  const isStepped = shallowRef(false);
  const step = () => {
    void glideIn(sectionRef, () => {
      isStepped.value = !isStepped.value;
    });
  };
  const toggle = () => {
    void glideIn(sectionRef, () => {
      isExpanded.value = !isExpanded.value;
    });
  };
  return { isExpanded, isStepped, sectionRef, step, toggle };
}

export const ElementCode = view<{
  components: readonly string[];
  element: Element;
  onInspect: () => void;
  subject: string;
}>(
  "ElementCode",
  { components: null, element: null, onInspect: null, subject: null },
  (props) => {
    const { isExpanded, isStepped, sectionRef, step, toggle } = useCodeView();
    const sites = useStore(onSitesLocated, () => locatedSites(props.element));
    const shown = computed(() =>
      shownSite({
        components: props.components,
        isStepped: isStepped.value,
        sites: sites.value,
      })
    );
    return () => {
      const { onInspect, subject } = props;
      const { site } = shown.value;
      return (
        <section
          aria-label="Code"
          class="dt-element-code"
          data-expanded={isExpanded.value}
          ref={sectionRef}
        >
          <CodeHead
            onInspect={onInspect}
            onStep={step}
            shown={shown.value}
            subject={subject}
          />
          {site?.file && (
            <SourceView
              action={() => (
                <ExpandToggle isExpanded={isExpanded.value} onToggle={toggle} />
              )}
              key={`${site.path}:${site.line}`}
              marks={UNMARKED}
              reading={readSource(
                site.file,
                UNMARKED,
                isExpanded.value ? WHOLE_FILE : ELEMENT_EXCERPT
              )}
            />
          )}
        </section>
      );
    };
  }
);
