import type { CSSProperties } from "vue";

import { presence } from "../motion/presence";
import { callSiteKey, overrideLabels } from "../overrides/call-sites";
import type { OverrideInstance } from "../overrides/scan-overrides";
import { instanceName } from "../panel/element-names";
import { useHeldWhileHovered } from "../shell/hover-target";
import { attached } from "../view/attached";
import { view } from "../view/view";
import { DotArrow } from "./arrow/dot-arrow";
import { useIsScrolling } from "./page-layout";
import type { DotAnchor } from "./use-dot-anchors";

const STAGGER_MS = 10;
const STAGGERED_DOTS = 8;

interface OverrideDotsProps {
  anchors: DotAnchor[];
  hovered: OverrideInstance | null;
  onHover: (instance: OverrideInstance | null) => void;
  onSelect: (instance: OverrideInstance) => void;
  selectedId: number | null;
  shown: OverrideInstance[];
  siteNumbers: Map<string, number>;
}

function dotStyle({
  index,
  isClipped,
  x,
  y,
}: DotAnchor & { index: number }): CSSProperties {
  return {
    animationDelay: `${Math.min(index, STAGGERED_DOTS) * STAGGER_MS}ms`,
    translate: `${x}px ${y}px`,
    visibility: isClipped ? "hidden" : undefined,
  };
}

const DotFace = view<{
  instance: OverrideInstance;
  labels: string;
  number: number | undefined;
}>("DotFace", { instance: null, labels: null, number: null }, (props) => () => {
  const { instance } = props;
  return (
    <>
      <DotArrow seed={String(instance.id)} />
      <span
        aria-hidden="true"
        class="dt-dot-chip"
        data-component={instanceName(instance)}
      >
        <span>{props.labels}</span>
      </span>
      <span aria-hidden="true" class="dt-dot-pin">
        {props.number}
      </span>
    </>
  );
});

function firstOfEachSite(anchors: DotAnchor[]): Set<number> {
  const firsts = new Map<string, number>();
  for (const { instance, isClipped } of anchors) {
    const site = callSiteKey(instance);
    if (!(isClipped || firsts.has(site))) {
      firsts.set(site, instance.id);
    }
  }
  return new Set(firsts.values());
}

function idsToShow(
  shown: OverrideInstance[],
  isScrolling: (node: Node | null) => boolean
): Set<number> {
  return new Set(
    shown.flatMap(({ id, node }) => (isScrolling(node) ? [] : [id]))
  );
}

interface DotProps {
  anchor: DotAnchor;
  index: number;
  isHovered: boolean;
  isNumbered: boolean;
  isOut: boolean;
  isSameSite: boolean;
  isSelected: boolean;
  number: number | undefined;
  onHover: (instance: OverrideInstance | null) => void;
  onSelect: (instance: OverrideInstance) => void;
}

const Dot = view<DotProps>(
  "Dot",
  {
    anchor: null,
    index: null,
    isHovered: null,
    isNumbered: null,
    isOut: null,
    isSameSite: null,
    isSelected: null,
    number: null,
    onHover: null,
    onSelect: null,
  },
  (props) => {
    const [place, hover] = useHeldWhileHovered(
      () => {
        const { aim, side, x, y } = props.anchor;
        return { aim, side, x, y };
      },
      (isHovered) => {
        props.onHover(isHovered ? props.anchor.instance : null);
      }
    );
    return () => {
      const { anchor, index, isOut, number } = props;
      const { instance } = anchor;
      const labels = overrideLabels(instance);
      return (
        <button
          aria-label={`${number ?? ""} ${instanceName(instance)} overrides ${labels}`.trim()}
          aria-pressed={props.isSelected}
          class="dt-dot"
          data-aim={place.value.aim}
          data-hovered={props.isHovered}
          data-numbered={props.isNumbered}
          data-out={isOut}
          data-same-site={props.isSameSite}
          data-side={place.value.side}
          inert={isOut}
          onClick={() => {
            props.onSelect(instance);
          }}
          {...hover}
          {...attached(presence)}
          style={dotStyle({ ...anchor, ...place.value, index })}
          type="button"
        >
          <DotFace instance={instance} labels={labels} number={number} />
        </button>
      );
    };
  }
);

export const OverrideDots = view<OverrideDotsProps>(
  "OverrideDots",
  {
    anchors: null,
    hovered: null,
    onHover: null,
    onSelect: null,
    selectedId: null,
    shown: null,
    siteNumbers: null,
  },
  (props) => {
    const isScrolling = useIsScrolling();
    return () => {
      const {
        anchors,
        hovered,
        onHover,
        onSelect,
        selectedId,
        shown,
        siteNumbers,
      } = props;
      const shownIds = idsToShow(shown, isScrolling.value);
      const hoveredSite = hovered ? callSiteKey(hovered) : null;
      const numbered = firstOfEachSite(anchors);

      return anchors.map((anchor, index) => {
        const { id } = anchor.instance;
        const site = callSiteKey(anchor.instance);
        return (
          <Dot
            anchor={anchor}
            index={index}
            isHovered={id === hovered?.id}
            isNumbered={numbered.has(id)}
            isOut={!shownIds.has(id)}
            isSameSite={hoveredSite === site}
            isSelected={id === selectedId}
            key={id}
            number={siteNumbers.get(site)}
            onHover={onHover}
            onSelect={onSelect}
          />
        );
      });
    };
  }
);
