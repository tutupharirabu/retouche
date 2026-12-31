import type { PropertyChange } from "../../../rules/class-diff";
import {
  COMPUTED_PROPERTY,
  type WatchedGroup,
} from "../../../rules/class-groups";
import { readSettledValues } from "../../stylesheets/settled-values";
import type { ElementOverride } from "../scan-overrides";
import { inlineStyleOf, skipTransitions } from "./strip-element";

type Declarations = readonly (readonly [string, string])[];

interface ElsewhereReading {
  after: string;
  before: string;
}

export type ElsewhereReadings = ReadonlyMap<PropertyChange, ElsewhereReading>;

const RELATIVE_SIZE = /\d(?:em|ex|ch|%)|larger|smaller|inherit/i;

/** Whether the declarations alone decide the text, so the current width shows what another one would. */
function isSelfContained(
  declarations: Declarations,
  isSettled: (declared: ReadonlyMap<string, string>) => boolean
): boolean {
  const declared = new Map(declarations);
  const size = declared.get("font-size");
  return size !== undefined && !RELATIVE_SIZE.test(size) && isSettled(declared);
}

function readWith(
  node: Element,
  declarations: Declarations,
  group: WatchedGroup
): string {
  const style = inlineStyleOf(node);
  const original = node.getAttribute("style");
  try {
    for (const [name, value] of declarations) {
      style?.setProperty(name, value, "important");
    }
    skipTransitions(node);
    return getComputedStyle(node).getPropertyValue(COMPUTED_PROPERTY[group]);
  } finally {
    // Chromium leaves `style=""` behind when it removes an attribute only scripts have written to.
    node.setAttribute("style", original ?? "");
    if (original === null) {
      node.removeAttribute("style");
    }
    skipTransitions(node);
  }
}

/** Reads what the element would show at the widths and in the states it is not in, by writing the same declarations on it and taking them off in the same task. */
export function measureElsewhere({
  changes,
  node,
}: ElementOverride): ElsewhereReadings {
  const isSettled = readSettledValues();
  return new Map(
    changes.flatMap((change) => {
      const { elsewhere, group } = change;
      if (
        !elsewhere ||
        !isSelfContained(elsewhere.after, isSettled) ||
        !isSelfContained(elsewhere.before, isSettled)
      ) {
        return [];
      }
      const reading = {
        after: readWith(node, elsewhere.after, group),
        before: readWith(node, elsewhere.before, group),
      };
      return [[change, reading] as const];
    })
  );
}
