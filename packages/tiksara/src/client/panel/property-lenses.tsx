import { WATCHED_GROUPS, type WatchedGroup } from "../../rules/class-groups";
import { presence } from "../motion/presence";
import type { CallSite } from "../overrides/call-sites";
import type { OverrideInstance } from "../overrides/scan-overrides";
import { PROPERTY_NAMES, PropertyIcon } from "../shell/property-icons";
import { attached } from "../view/attached";
import { view } from "../view/view";

export const CORNER_LENS = "corners";

export type Lens = WatchedGroup | typeof CORNER_LENS;

interface PropertySummary {
  count: number;
  group: WatchedGroup;
}

export function changesProperty(
  instance: OverrideInstance,
  group: WatchedGroup
): boolean {
  return instance.overrides.some(({ groups }) => groups.includes(group));
}

export function propertiesOf(instance: OverrideInstance): WatchedGroup[] {
  return WATCHED_GROUPS.filter((group) => changesProperty(instance, group));
}

function summarizeProperties(
  sites: CallSite[],
  active: Lens | null
): PropertySummary[] {
  return WATCHED_GROUPS.map((group) => ({
    count: sites.filter(({ lead }) => changesProperty(lead, group)).length,
    group,
  })).filter(({ count, group }) => count > 0 || group === active);
}

function wheelSideways(strip: HTMLElement): () => void {
  const onWheel = (event: WheelEvent) => {
    const room = strip.scrollWidth - strip.clientWidth;
    const along = Math.abs(event.deltaY) > Math.abs(event.deltaX);
    const next = Math.min(room, Math.max(0, strip.scrollLeft + event.deltaY));
    if (!along || next === strip.scrollLeft) {
      return;
    }
    event.preventDefault();
    strip.scrollLeft = next;
  };
  strip.addEventListener("wheel", onWheel, { passive: false });
  return () => {
    strip.removeEventListener("wheel", onWheel);
  };
}

interface CornerLensProps {
  count: number;
  isActive: boolean;
  onPress: () => void;
}

const CornerLens = view<CornerLensProps>(
  "CornerLens",
  { count: null, isActive: null, onPress: null },
  (props) => () => {
    const { count, isActive, onPress } = props;
    if (count === 0 && !isActive) {
      return null;
    }
    return (
      <li key={undefined} {...attached(presence)}>
        <button
          aria-pressed={isActive}
          class="dt-lens"
          data-idle={count === 0}
          onClick={onPress}
          type="button"
        >
          <span>Corners</span>
          <b>{count}</b>
        </button>
      </li>
    );
  }
);

interface PropertyLensProps {
  isActive: boolean;
  onPress: () => void;
  summary: PropertySummary;
}

const PropertyLens = view<PropertyLensProps>(
  "PropertyLens",
  { isActive: null, onPress: null, summary: null },
  (props) => () => {
    const { isActive, onPress, summary } = props;
    const { count, group } = summary;
    return (
      <li key={undefined} {...attached(presence)}>
        <button
          aria-pressed={isActive}
          class="dt-lens"
          data-idle={count === 0}
          onClick={onPress}
          type="button"
        >
          <span class="dt-lens-icon">
            <PropertyIcon group={group} />
          </span>
          <span>{PROPERTY_NAMES[group]}</span>
          <b>{count}</b>
        </button>
      </li>
    );
  }
);

interface AllLensProps {
  count: number;
  isActive: boolean;
  onPress: () => void;
}

const AllLens = view<AllLensProps>(
  "AllLens",
  { count: null, isActive: null, onPress: null },
  (props) => () => {
    const { count, isActive, onPress } = props;
    return (
      <li>
        <button
          aria-pressed={isActive}
          class="dt-lens"
          onClick={onPress}
          type="button"
        >
          <span>All</span>
          <b>{count}</b>
        </button>
      </li>
    );
  }
);

interface PropertyLensesProps {
  active: Lens | null;
  corners: number;
  onFilter: (lens: Lens | null) => void;
  sites: CallSite[];
}

export const PropertyLenses = view<PropertyLensesProps>(
  "PropertyLenses",
  { active: null, corners: null, onFilter: null, sites: null },
  (props) => () => {
    const { active, corners, onFilter, sites } = props;
    const summaries = summarizeProperties(sites, active);
    return (
      <div class="dt-lenses" {...attached(presence)}>
        <ul
          aria-label="Filter overrides"
          class="dt-lens-strip"
          {...attached(wheelSideways)}
        >
          <AllLens
            count={sites.length + corners}
            isActive={active === null}
            onPress={() => {
              onFilter(null);
            }}
          />
          {summaries.map((summary) => (
            <PropertyLens
              isActive={summary.group === active}
              key={summary.group}
              onPress={() => {
                onFilter(summary.group);
              }}
              summary={summary}
            />
          ))}
          <CornerLens
            count={corners}
            isActive={active === CORNER_LENS}
            onPress={() => {
              onFilter(CORNER_LENS);
            }}
          />
        </ul>
      </div>
    );
  }
);
