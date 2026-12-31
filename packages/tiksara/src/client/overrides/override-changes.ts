import { type PropertyChange, propertyChanges } from "../../rules/class-diff";
import { readSheetGroups } from "../stylesheets/sheet-groups";
import type { OverrideInstance } from "./scan-overrides";

/** `componentClasses` are the ones a component renders without its overrides. */
export function changesOf(
  instance: OverrideInstance,
  componentClasses: string[]
): PropertyChange[] {
  return instance.kind === "element"
    ? instance.changes
    : propertyChanges({
        componentClasses,
        overrides: instance.overrides,
        sheetGroups: readSheetGroups(),
      });
}
