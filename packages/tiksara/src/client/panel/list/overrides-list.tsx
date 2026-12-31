import type { PropertyChange } from "../../../rules/class-diff";
import { CornerRows } from "../../corners/corner-rows";
import type { CornerFinding } from "../../corners/measure/measure-corners";
import { RenderCount } from "../../inspector/inspector";
import { presence } from "../../motion/presence";
import type { CallSite } from "../../overrides/call-sites";
import { changesOf } from "../../overrides/override-changes";
import type {
  OverrideInstance,
  ScanOptions,
} from "../../overrides/scan-overrides";
import { hoverTarget } from "../../shell/hover-target";
import { PROPERTY_NAMES } from "../../shell/property-icons";
import { attached } from "../../view/attached";
import { view } from "../../view/view";
import { instanceTag } from "../element-names";
import { CORNER_LENS, type Lens, propertiesOf } from "../property-lenses";
import { focusNeighbourRow } from "./row-keys";
import { type BeforeClasses, useBeforeClasses } from "./use-before-classes";

const SNIPPET_LENGTH = 48;

function snippetOf(node: Element | null): string {
  const text = node?.textContent.replaceAll(/\s+/g, " ").trim() ?? "";
  if (text === "") {
    return node ? `<${node.tagName.toLowerCase()}>` : "Not on the page";
  }
  return text.length > SNIPPET_LENGTH
    ? `${text.slice(0, SNIPPET_LENGTH - 1)}...`
    : text;
}

export function groupByComponent(sites: CallSite[]): [string, CallSite[]][] {
  const groups = new Map<string, CallSite[]>();
  for (const site of sites) {
    const group = groups.get(site.lead.component);
    if (group) {
      group.push(site);
    } else {
      groups.set(site.lead.component, [site]);
    }
  }
  return [...groups.entries()];
}

function replacements(changes: PropertyChange[]): [string, string][] {
  const pairs = new Map<string, string[]>();
  for (const { added, removed } of changes) {
    const key = added.join(" ");
    pairs.set(key, [...new Set([...(pairs.get(key) ?? []), ...removed])]);
  }
  return Array.from(pairs, ([added, removed]) => [removed.join(" "), added]);
}

interface RowChangeProps {
  beforeClasses: string[] | null | undefined;
  instance: OverrideInstance;
}

const RowChange = view<RowChangeProps>(
  "RowChange",
  { beforeClasses: null, instance: null },
  (props) => () => {
    const { beforeClasses, instance } = props;
    const pairs = replacements(changesOf(instance, beforeClasses ?? []));
    return (
      <span
        class="dt-row-change"
        data-pending={
          instance.kind === "component" && beforeClasses === undefined
        }
        title={pairs
          .map(([removed, added]) =>
            removed === "" ? added : `${removed} -> ${added}`
          )
          .join(" · ")}
      >
        {pairs.map(([removed, added], index) => (
          <span key={added}>
            {index > 0 && <span class="dt-row-sep"> · </span>}
            {removed !== "" && (
              <>
                <mark data-change="removed">{removed}</mark>
                {" -> "}
              </>
            )}
            <mark data-change="added">{added}</mark>
          </span>
        ))}
      </span>
    );
  }
);

interface OverrideRowProps {
  beforeClasses: string[] | null | undefined;
  isHovered: boolean;
  number: number | undefined;
  onHover: (instance: OverrideInstance | null) => void;
  onSelect: (instance: OverrideInstance) => void;
  site: CallSite;
}

const OverrideRow = view<OverrideRowProps>(
  "OverrideRow",
  {
    beforeClasses: null,
    isHovered: null,
    number: null,
    onHover: null,
    onSelect: null,
    site: null,
  },
  (props) => () => {
    const { beforeClasses, isHovered, number, onHover, onSelect, site } = props;
    const { instances, lead } = site;
    return (
      <button
        class="dt-row"
        data-hovered={isHovered}
        data-instance-id={lead.id}
        onClick={() => {
          onHover(null);
          onSelect(lead);
        }}
        onKeydown={focusNeighbourRow}
        {...hoverTarget((isEntered) => {
          onHover(isEntered ? lead : null);
        })}
        type="button"
      >
        <span class="dt-num">{number}</span>
        <span class="dt-row-text">{snippetOf(lead.node)}</span>
        <span class="dt-row-props">
          <RenderCount renders={instances.length} />
          <span class="dt-row-names">
            {propertiesOf(lead)
              .map((group) => PROPERTY_NAMES[group])
              .join(" · ")}
          </span>
        </span>
        <RowChange beforeClasses={beforeClasses} instance={lead} />
      </button>
    );
  }
);

function emptyTitleOf(filter: Lens | null): string {
  if (filter === null) {
    return "No overrides";
  }
  return filter === CORNER_LENS
    ? "No corner misfits left"
    : `No ${PROPERTY_NAMES[filter].toLowerCase()} overrides left`;
}

function watchedText({ components, config }: ScanOptions): string {
  const count = components.length;
  const watched = [
    count > 0 && `${count} ${count === 1 ? "component" : "components"}`,
    config.elements && "plain HTML elements",
  ].filter(Boolean);
  return `Watching ${watched.join(" and ")}.`;
}

interface EmptyOverridesProps {
  filter: Lens | null;
  scan: ScanOptions;
}

const EmptyOverrides = view<EmptyOverridesProps>(
  "EmptyOverrides",
  { filter: null, scan: null },
  (props) => () => (
    <div class="dt-empty">
      <p class="dt-empty-title">{emptyTitleOf(props.filter)}</p>
      {props.filter === null && <p>{watchedText(props.scan)}</p>}
    </div>
  )
);

interface SiteGroupsProps {
  beforeClasses: BeforeClasses;
  groups: [string, CallSite[]][];
  hoveredKey: string | null;
  isCounted: boolean;
  onHover: (instance: OverrideInstance | null) => void;
  onSelect: (instance: OverrideInstance) => void;
  siteNumbers: Map<string, number>;
}

const SiteGroups = view<SiteGroupsProps>(
  "SiteGroups",
  {
    beforeClasses: null,
    groups: null,
    hoveredKey: null,
    isCounted: null,
    onHover: null,
    onSelect: null,
    siteNumbers: null,
  },
  (props) => () => {
    const {
      beforeClasses,
      groups,
      hoveredKey,
      isCounted,
      onHover,
      onSelect,
      siteNumbers,
    } = props;
    return groups.map(([component, group]) => (
      <section aria-label={component} key={component} {...attached(presence)}>
        <h3 class="dt-group">
          {group[0] && instanceTag(group[0].lead)}
          {isCounted && <span class="dt-group-count">{group.length}</span>}
        </h3>
        <ul class="dt-list">
          {group.map((site) => (
            <li key={site.key} {...attached(presence)}>
              <OverrideRow
                beforeClasses={beforeClasses.get(site.lead)}
                isHovered={site.key === hoveredKey}
                number={siteNumbers.get(site.key)}
                onHover={onHover}
                onSelect={onSelect}
                site={site}
              />
            </li>
          ))}
        </ul>
      </section>
    ));
  }
);

interface OverridesListProps {
  corners: CornerFinding[];
  filter: Lens | null;
  hoveredKey: string | null;
  isShown: boolean;
  onHover: (instance: OverrideInstance | null) => void;
  onInspect: (element: Element) => void;
  onSelect: (instance: OverrideInstance) => void;
  scan: ScanOptions;
  siteNumbers: Map<string, number>;
  sites: CallSite[];
}

export const OverridesList = view<OverridesListProps>(
  "OverridesList",
  {
    corners: null,
    filter: null,
    hoveredKey: null,
    isShown: null,
    onHover: null,
    onInspect: null,
    onSelect: null,
    scan: null,
    siteNumbers: null,
    sites: null,
  },
  (props) => {
    const beforeClasses = useBeforeClasses(
      () => props.sites,
      () => props.isShown
    );
    return () => {
      const { corners, filter, scan, sites } = props;
      if (sites.length === 0 && corners.length === 0) {
        return <EmptyOverrides filter={filter} scan={scan} />;
      }
      const groups = groupByComponent(sites);
      // A count on a lone group repeats the lens total.
      const isCounted = groups.length + (corners.length > 0 ? 1 : 0) > 1;
      return (
        <>
          <SiteGroups
            beforeClasses={beforeClasses.value}
            groups={groups}
            hoveredKey={props.hoveredKey}
            isCounted={isCounted}
            onHover={props.onHover}
            onSelect={props.onSelect}
            siteNumbers={props.siteNumbers}
          />
          <CornerRows
            corners={corners}
            isCounted={isCounted}
            onInspect={props.onInspect}
          />
        </>
      );
    };
  }
);
