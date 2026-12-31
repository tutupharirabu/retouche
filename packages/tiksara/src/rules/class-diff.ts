import { WATCHED_GROUPS, type WatchedGroup } from "./class-groups";
import { parseClassToken } from "./class-token";
import {
  type Override,
  type OverrideTarget,
  type SheetGroups,
  watchedGroupsOf,
} from "./find-overrides";

/** Viewport widths in px, from the first up to the second. */
export type WidthRange = readonly [number, number];

/** What an element gets where a change applies, as CSS declarations, when that is not at rest. */
export interface Elsewhere {
  after: readonly (readonly [string, string])[];
  before: readonly (readonly [string, string])[];
  widths: WidthRange;
}

export interface PropertyChange {
  added: string[];
  appliesAtRest: boolean;
  elsewhere?: Elsewhere;
  group: WatchedGroup;
  removed: string[];
}

/** Names the widths of a change that is not at rest: `below 810px`. */
export function widthsText({ elsewhere }: PropertyChange): string | null {
  const [from, to] = (elsewhere?.widths ?? [0, Number.POSITIVE_INFINITY]).map(
    Math.ceil
  );
  if (
    from === undefined ||
    to === undefined ||
    (from === 0 && to === Number.POSITIVE_INFINITY)
  ) {
    return null;
  }
  if (from === 0) {
    return `below ${to}px`;
  }
  return to === Number.POSITIVE_INFINITY
    ? `from ${from}px`
    : `${from}px to ${to - 1}px`;
}

interface ClassListChange {
  change: "added" | "kept" | "removed";
  token: string;
}

interface ClassifiedToken {
  groups: WatchedGroup[];
  token: string;
  variants: string;
}

function classify(token: string, sheetGroups: SheetGroups): ClassifiedToken {
  return {
    groups: watchedGroupsOf(token, sheetGroups),
    token,
    variants: parseClassToken(token).variants.join(":"),
  };
}

function replacedTokens(
  componentTokens: ClassifiedToken[],
  options: { group: WatchedGroup; variants: string | null }
): string[] {
  return componentTokens
    .filter(
      ({ groups, variants }) =>
        groups.includes(options.group) &&
        (options.variants === null || variants === options.variants)
    )
    .map(({ token }) => token);
}

function variantsOf(
  target: OverrideTarget,
  sheetGroups: SheetGroups
): string | null {
  if (target.kind === "class") {
    return classify(target.token, sheetGroups).variants;
  }
  const scope = target.kind === "style" ? target.scope : "";
  return scope === "" ? null : scope;
}

export function propertyChanges(options: {
  componentClasses: string[];
  overrides: Override[];
  sheetGroups: SheetGroups;
}): PropertyChange[] {
  const componentTokens = options.componentClasses.map((token) =>
    classify(token, options.sheetGroups)
  );
  const changes = new Map<string, PropertyChange>();
  for (const override of options.overrides) {
    const variants = variantsOf(override.target, options.sheetGroups);
    for (const group of override.groups) {
      const key = `${group} ${variants ?? "style"}`;
      const change = changes.get(key) ?? {
        added: [],
        appliesAtRest: (variants ?? "") === "",
        group,
        removed: replacedTokens(componentTokens, { group, variants }),
      };
      change.added.push(override.label);
      changes.set(key, change);
    }
  }
  return [...changes.values()].toSorted(
    (a, b) => WATCHED_GROUPS.indexOf(a.group) - WATCHED_GROUPS.indexOf(b.group)
  );
}

export function diffClassList(
  before: string[],
  after: string[]
): ClassListChange[] {
  const removedOrKept = before.map((token) => ({
    change: after.includes(token) ? ("kept" as const) : ("removed" as const),
    token,
  }));
  const added = after
    .filter((token) => !before.includes(token))
    .map((token) => ({ change: "added" as const, token }));
  return [...removedOrKept, ...added];
}
