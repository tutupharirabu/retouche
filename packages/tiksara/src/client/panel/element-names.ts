import type { OverrideInstance } from "../overrides/scan-overrides";

export function componentTag(component: string): string {
  return `<${component} />`;
}

export function elementTag(component: string | null, tag: string): string {
  return component === null ? `<${tag}>` : componentTag(component);
}

export function instanceTag({ component, kind }: OverrideInstance): string {
  return elementTag(kind === "element" ? null : component, component);
}

/** In a sentence, where a component goes by its bare name. */
export function instanceName(instance: OverrideInstance): string {
  return instance.kind === "element"
    ? instanceTag(instance)
    : instance.component;
}
