import { computed, type ComputedRef, shallowRef } from "vue";

import type { VueSite } from "../../source/vue-site";
import { type CodeSite, MISSING_SITE } from "../code/element-source";
import type {
  ComponentOverride,
  OverrideInstance,
  UnmarkedSite,
} from "../overrides/scan-overrides";
import { afterRender } from "../view/after-render";
import {
  sourceOfElement,
  sourceOfInstance,
  vueName,
  type VueSource,
} from "../vue/vue-tree";

export type SiteState = CodeSite | { kind: "loading" };

export interface InstanceSites {
  callSite: SiteState;
  component: SiteState;
  componentName: string | null;
}

const LOADING: InstanceSites = {
  callSite: { kind: "loading" },
  component: { kind: "loading" },
  componentName: null,
};

const NO_SITES: InstanceSites = {
  callSite: MISSING_SITE,
  component: MISSING_SITE,
  componentName: null,
};

function vueSourceOf(source: ComponentOverride | Element): VueSource | null {
  return source instanceof Element
    ? sourceOfElement(source)
    : sourceOfInstance(source.instance);
}

function vueCodeSite(site: UnmarkedSite | VueSite | null): CodeSite {
  if (!site) {
    return MISSING_SITE;
  }
  const { column, fileName, line } = site;
  return {
    kind: "found",
    request: { column: column === null ? null : column - 1, fileName, line },
  };
}

export async function locateSites(
  source: OverrideInstance | Element,
  _components: readonly string[]
): Promise<InstanceSites> {
  if (!(source instanceof Element) && source.kind === "element") {
    return { ...NO_SITES, callSite: vueCodeSite(source.source) };
  }
  const vue = await Promise.resolve(vueSourceOf(source));
  if (!vue) {
    return NO_SITES;
  }
  return {
    callSite: vueCodeSite(vue.callSite),
    component: vueCodeSite(vue.component),
    componentName: vueName(vue.owner),
  };
}

interface LocatedSites {
  sites: InstanceSites;
  subject: Element | number;
}

function subjectOf(source: OverrideInstance | Element): Element | number {
  return source instanceof Element ? source : source.id;
}

export function useInstanceSites(
  source: () => OverrideInstance | Element,
  components: () => readonly string[]
): ComputedRef<InstanceSites> {
  const located = shallowRef<LocatedSites | null>(null);
  afterRender(
    () => [source(), components()] as const,
    ([current, names]) => {
      let isCurrent = true;
      const subject = subjectOf(current);
      const show = async () => {
        const sites = await locateSites(current, names);
        if (isCurrent) {
          located.value = { sites, subject };
        }
      };
      void show();
      return () => {
        isCurrent = false;
      };
    }
  );
  return computed(() => {
    const subject = subjectOf(source());
    const found = located.value;
    return found?.subject === subject ? found.sites : LOADING;
  });
}
