import type { PropertyChange } from "../../../rules/class-diff";
import {
  COMPUTED_PROPERTY,
  WATCHED_GROUPS,
  type WatchedGroup,
} from "../../../rules/class-groups";
import { stripVue } from "../../vue/vue-overrides";
import { firstElement } from "../../vue/vue-tree";
import type { OverrideInstance } from "../scan-overrides";
import { type ElsewhereReadings, measureElsewhere } from "./measure-elsewhere";
import { stripElement } from "./strip-element";

export interface ComputedReading {
  after: string;
  before: string | null;
  group: WatchedGroup;
  property: string;
}

export interface OverrideMeasurement {
  afterClasses: string[];
  beforeClasses: string[] | null;
  elsewhere: ElsewhereReadings;
  readings: ComputedReading[];
}

/** What a change shows without and with the override, where it applies. */
export function readingOf(
  change: PropertyChange,
  measurement: Pick<OverrideMeasurement, "elsewhere" | "readings"> | null
): Pick<ComputedReading, "after" | "before"> | null {
  const found = change.appliesAtRest
    ? measurement?.readings.find(({ group }) => group === change.group)
    : measurement?.elsewhere.get(change);
  return found ?? null;
}

export function canStripOverride(instance: OverrideInstance): boolean {
  return instance.kind === "element" || !instance.instance.isUnmounted;
}

export function stripOverride(instance: OverrideInstance): () => void {
  return instance.kind === "element"
    ? stripElement(instance)
    : stripVue(instance.instance, instance.overrides);
}

function hostNode(instance: OverrideInstance): Element | null {
  return instance.kind === "element"
    ? instance.node
    : (firstElement(instance.instance) ?? instance.node);
}

export function measureBeforeClasses(
  instances: OverrideInstance[]
): Map<OverrideInstance, string[] | null> {
  const before = new Map<OverrideInstance, string[] | null>(
    instances.map((instance) => [instance, null] as const)
  );
  for (const instance of instances) {
    // What an element replaces is known from its classes, without touching the page.
    if (instance.kind === "component" && canStripOverride(instance)) {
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
    elsewhere:
      instance.kind === "element" ? measureElsewhere(instance) : new Map(),
    readings: groups.map((group, index) => ({
      after: after.values[index] ?? "",
      before: before?.values[index] ?? null,
      group,
      property: COMPUTED_PROPERTY[group],
    })),
  };
}
