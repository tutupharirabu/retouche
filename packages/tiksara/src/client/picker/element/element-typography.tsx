import {
  COMPUTED_PROPERTY,
  WATCHED_GROUPS,
  type WatchedGroup,
} from "../../../rules/class-groups";
import { watchedGroupsOf } from "../../../rules/find-overrides";
import { Value } from "../../inspector/property-diff";
import { PROPERTY_NAMES, PropertyIcon } from "../../shell/property-icons";
import { readSheetGroups } from "../../stylesheets/sheet-groups";
import { view } from "../../view/view";

export interface TypeReading {
  classes: string[];
  group: WatchedGroup;
  value: string;
}

const TEXT_FIELDS = new Set(["INPUT", "SELECT", "TEXTAREA"]);

export function rendersText(element: Element): boolean {
  return (
    Boolean(element.textContent.trim()) || TEXT_FIELDS.has(element.tagName)
  );
}

export function readTypography(element: Element): TypeReading[] {
  const computed = getComputedStyle(element);
  const sheetGroups = readSheetGroups();
  const tokens = [...element.classList];
  return WATCHED_GROUPS.map((group) => ({
    classes: tokens.filter((token) =>
      watchedGroupsOf(token, sheetGroups).includes(group)
    ),
    group,
    value: computed.getPropertyValue(COMPUTED_PROPERTY[group]),
  }));
}

export const ElementTypography = view<{ element: Element }>(
  "ElementTypography",
  { element: null },
  (props) => () => {
    const { element } = props;
    if (!rendersText(element)) {
      return (
        <p class="dt-hint">
          This element renders no text, so it has no typography to measure.
        </p>
      );
    }
    return (
      <ul aria-label="Typography" class="dt-diff">
        {readTypography(element).map(({ classes, group, value }) => (
          <li class="dt-diff-row" key={group}>
            <span class="dt-diff-group">
              <PropertyIcon group={group} />
              {PROPERTY_NAMES[group]}
            </span>
            <span class="dt-diff-sides">
              {classes.map((token) => (
                <code class="dt-token" key={token}>
                  {token}
                </code>
              ))}
              {value === "" ? (
                <span class="dt-value">not measured</span>
              ) : (
                <Value group={group} isAdded value={value} />
              )}
            </span>
          </li>
        ))}
      </ul>
    );
  }
);
