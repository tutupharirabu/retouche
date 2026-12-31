import type { PropertyChange } from "../../rules/class-diff";
import type { CompiledConfig, Override } from "../../rules/find-overrides";
import type { VueSite } from "../../source/vue-site";
import { scanElements } from "../vue/element-overrides";
import { scanVue } from "../vue/vue-overrides";
import type { VueInstance } from "../vue/vue-tree";

export type { SheetGroups } from "../../rules/find-overrides";

interface Overridden {
  component: string;
  id: number;
  overrides: Override[];
  revision: string;
  site: string;
}

export interface ComponentOverride extends Overridden {
  instance: VueInstance;
  kind: "component";
  node: Element | null;
}

/** A file whose tags carry no mark, as JSX leaves them. */
export interface UnmarkedSite {
  column: null;
  fileName: string;
  line: null;
}

/** A plain element: its `component` is its tag. */
export interface ElementOverride extends Overridden {
  changes: PropertyChange[];
  kind: "element";
  node: Element;
  source: UnmarkedSite | VueSite | null;
}

export type OverrideInstance = ComponentOverride | ElementOverride;

export interface ScanOptions {
  components: string[];
  config: CompiledConfig;
}

export function scanOverrides(options: ScanOptions): OverrideInstance[] {
  const components = scanVue(options);
  return options.config.elements
    ? [...components, ...scanElements(options)]
    : components;
}
