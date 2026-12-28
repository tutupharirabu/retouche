import {
  allowsCorners,
  type CompiledConfig,
} from "../../../rules/find-overrides";
import { componentOf } from "../../picker/element/located-sites";
import { paintScan } from "./corner-paint";
import { type MeasuredCorner, measuredCornerOf } from "./measured-corner";

export interface CornerFinding extends MeasuredCorner {
  component: string | null;
  container: string | null;
}

function named(corner: MeasuredCorner): CornerFinding {
  return {
    ...corner,
    component: componentOf(corner.element),
    container: componentOf(corner.outer),
  };
}

export function cornerFindingOf(element: Element): CornerFinding | null {
  const corner = measuredCornerOf(element);
  return corner && named(corner);
}

export function measureCorners(config: CompiledConfig): CornerFinding[] {
  const scan = paintScan();
  return [...document.body.querySelectorAll("*")].flatMap((element) => {
    const corner = measuredCornerOf(element, scan);
    if (!corner) {
      return [];
    }
    const finding = named(corner);
    return allowsCorners(config, finding.component) ? [] : [finding];
  });
}
