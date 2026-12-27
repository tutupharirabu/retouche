import { useEffect, useState } from "react";

import type { VueSite } from "../../source/vue-site";
import {
  appOwnerOf,
  type CodeSite,
  componentSite,
  creationSite,
  MISSING_SITE,
} from "../code/element-source";
import { fiberOfNode, ownerName, type ReactOwner } from "../fiber/react-fiber";
import type { OverrideInstance } from "../fiber/scan-overrides";
import { nameInConfig } from "../fiber/watched-component";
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

async function creationOf(
  source: OverrideInstance | Element,
  components: readonly string[]
): Promise<ReactOwner | null> {
  if (source instanceof Element) {
    return await appOwnerOf(source, components).catch(
      () => fiberOfNode(source)?._debugOwner ?? null
    );
  }
  const { origin } = source;
  if (origin.kind === "vue") {
    return null;
  }
  return origin.kind === "client" ? origin.fiber : origin.info;
}

function vueSourceOf(source: OverrideInstance | Element): VueSource | null {
  if (source instanceof Element) {
    return sourceOfElement(source);
  }
  return source.origin.kind === "vue"
    ? sourceOfInstance(source.origin.instance)
    : null;
}

function vueCodeSite(site: VueSite | null): CodeSite {
  if (!site) {
    return MISSING_SITE;
  }
  const { column, fileName, line } = site;
  return {
    kind: "found",
    request: { column: column - 1, fileName, line, mappedCode: null },
  };
}

export async function locateSites(
  source: OverrideInstance | Element,
  components: readonly string[]
): Promise<InstanceSites> {
  const vue = vueSourceOf(source);
  if (vue) {
    return {
      callSite: vueCodeSite(vue.callSite),
      component: vueCodeSite(vue.component),
      componentName: nameInConfig(vueName(vue.owner), components),
    };
  }
  const creation = await creationOf(source, components);
  const node = source instanceof Element ? source : source.node;
  const [callSite, component] = await Promise.all([
    creation ? creationSite(creation).catch(() => MISSING_SITE) : MISSING_SITE,
    node
      ? componentSite({ component: creation, node }).catch(() => MISSING_SITE)
      : MISSING_SITE,
  ]);
  return {
    callSite,
    component,
    componentName: nameInConfig(ownerName(creation), components),
  };
}

interface LocatedSites {
  sites: InstanceSites;
  subject: Element | number;
}

export function useInstanceSites(
  source: OverrideInstance | Element,
  components: readonly string[]
): InstanceSites {
  const subject = source instanceof Element ? source : source.id;
  const [located, setLocated] = useState<LocatedSites | null>(null);
  useEffect(() => {
    let isCurrent = true;
    const show = async () => {
      const sites = await locateSites(source, components);
      if (isCurrent) {
        setLocated({ sites, subject });
      }
    };
    void show();
    return () => {
      isCurrent = false;
    };
  }, [components, source, subject]);
  return located?.subject === subject ? located.sites : LOADING;
}
