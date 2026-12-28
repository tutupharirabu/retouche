import {
  COMPUTED_PROPERTY,
  WATCHED_GROUPS,
  type WatchedGroup,
} from "../../../rules/class-groups";
import { stripVue } from "../../vue/vue-overrides";
import { firstElement } from "../../vue/vue-tree";
import type { OverrideInstance } from "../scan-overrides";

export interface ComputedReading {
  after: string;
  before: string | null;
  group: WatchedGroup;
  property: string;
}

export interface OverrideMeasurement {
  afterClasses: string[];
  beforeClasses: string[] | null;
  readings: ComputedReading[];
}

export function canStripOverride(instance: OverrideInstance): boolean {
  return !instance.instance.isUnmounted;
}

export function stripOverride(instance: OverrideInstance): () => void {
  return stripVue(instance.instance, instance.overrides);
}

function hostNode(instance: OverrideInstance): Element | null {
  return firstElement(instance.instance) ?? instance.node;
}

export function measureBeforeClasses(
  instances: OverrideInstance[]
): Map<OverrideInstance, string[] | null> {
  const before = new Map<OverrideInstance, string[] | null>(
    instances.map((instance) => [instance, null] as const)
  );
  for (const instance of instances) {
    if (canStripOverride(instance)) {
      const restore = stripOverride(instance);
      try {
        before.set(instance, [...(hostNode(instance)?.classList ?? [])]);
      } finally {
        restore();
      }
    }
  }
  return before;
}

interface HostReading {
  classes: string[];
  values: string[];
}

function readHost(
  instance: OverrideInstance,
  groups: WatchedGroup[]
): HostReading {
  const node = hostNode(instance);
  const computed = node ? getComputedStyle(node) : null;
  return {
    classes: node ? [...node.classList] : [],
    values: groups.map(
      (group) => computed?.getPropertyValue(COMPUTED_PROPERTY[group]) ?? ""
    ),
  };
}

export function measureOverride(
  instance: OverrideInstance
): OverrideMeasurement {
  const groups = WATCHED_GROUPS.filter((group) =>
    instance.overrides.some((override) => override.groups.includes(group))
  );
  const after = readHost(instance, groups);
  let before: HostReading | null = null;
  if (canStripOverride(instance)) {
    const restore = stripOverride(instance);
    try {
      before = readHost(instance, groups);
    } finally {
      restore();
    }
  }
  return {
    afterClasses: after.classes,
    beforeClasses: before?.classes ?? null,
    readings: groups.map((group, index) => ({
      after: after.values[index] ?? "",
      before: before?.values[index] ?? null,
      group,
      property: COMPUTED_PROPERTY[group],
    })),
  };
}
