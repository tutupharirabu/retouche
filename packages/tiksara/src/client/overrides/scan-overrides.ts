import type { CompiledConfig, Override } from "../../rules/find-overrides";
import { scanVue } from "../vue/vue-overrides";
import type { VueInstance } from "../vue/vue-tree";

export type { SheetGroups } from "../../rules/find-overrides";

export interface OverrideInstance {
  component: string;
  id: number;
  instance: VueInstance;
  node: Element | null;
  overrides: Override[];
  revision: string;
  site: string;
}

export interface ScanOptions {
  components: string[];
  config: CompiledConfig;
}

export function scanOverrides(options: ScanOptions): OverrideInstance[] {
  return scanVue(options);
}
