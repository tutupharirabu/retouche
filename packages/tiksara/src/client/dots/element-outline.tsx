import { computed, type Ref, shallowRef, type VNodeChild, watch } from "vue";

import { presence } from "../motion/presence";
import {
  type VisibleViewport,
  visibleViewport,
} from "../picker/aim/visible-viewport";
import { CheckIcon } from "../shell/icons";
import { afterRender } from "../view/after-render";
import { attached } from "../view/attached";
import { view } from "../view/view";
import { onPageLayoutChange, useIsScrolling } from "./page-layout";
import { visibleBox } from "./visible-box";

export type OutlineTone = "note" | "override" | "resolved";

const LABEL_ROOM = 30;
const LABEL_WIDTH = 260;
const LABEL_EDGE = 4;

function labelSide(rect: DOMRect, viewport: VisibleViewport): string {
  if (rect.top - viewport.top >= LABEL_ROOM) {
    return "above";
  }
  return rect.bottom + LABEL_ROOM <= viewport.top + viewport.height
    ? "below"
    : "inside";
}

function placeLabel(box: HTMLElement, rect: DOMRect): void {
  const viewport = visibleViewport();
  box.dataset.label = labelSide(rect, viewport);
  box.dataset.labelAlign =
    rect.left > viewport.left + viewport.width - LABEL_WIDTH ? "end" : "start";
  box.style.setProperty(
    "--label-x",
    `${Math.max(0, viewport.left + LABEL_EDGE - rect.left)}px`
  );
}

function useOutlineBox(
  layerRef: Readonly<Ref<HTMLElement | null>>,
  node: () => Element | null
): Readonly<Ref<HTMLDivElement | null>> {
  const boxRef = shallowRef<HTMLDivElement | null>(null);

  afterRender(
    () => [layerRef, node()] as const,
    ([, current]) => {
      const box = boxRef.value;
      const layer = layerRef.value;
      if (!(box && layer)) {
        return;
      }
      if (!current) {
        box.dataset.shown = "false";
        return;
      }
      let placed = "";
      const place = (glides: boolean) => {
        const origin = layer.getBoundingClientRect();
        const rect = visibleBox(current) ?? new DOMRect();
        const at = `${rect.left - origin.left}px ${rect.top - origin.top}px`;
        const where = `${at} ${rect.width} ${rect.height}`;
        if (placed === where) {
          return;
        }
        placed = where;
        box.dataset.glide = String(glides);
        box.style.width = `${rect.width}px`;
        box.style.height = `${rect.height}px`;
        box.style.translate = at;
        box.style.setProperty(
          "--radius",
          getComputedStyle(current).borderTopLeftRadius
        );
        box.dataset.shown = String(rect.width > 0 && rect.height > 0);
        placeLabel(box, rect);
      };
      place(box.dataset.shown === "true");
      return onPageLayoutChange(() => {
        place(false);
      });
    }
  );

  return boxRef;
}

interface ElementOutlineProps {
  kind: "hover" | "pick" | "picked" | "selected";
  label?: () => VNodeChild;
  layerRef: Readonly<Ref<HTMLElement | null>>;
  node: Element | null;
  tone: OutlineTone;
}

export const ElementOutline = view<ElementOutlineProps>(
  "ElementOutline",
  { kind: null, label: null, layerRef: null, node: null, tone: null },
  (props) => {
    const isScrolling = useIsScrolling();
    const outlineNode = computed(() => {
      const scrolling = isScrolling.value;
      return scrolling(props.node) ? null : props.node;
    });
    const boxRef = useOutlineBox(props.layerRef, () => outlineNode.value);
    const placements = shallowRef(0);
    let target: Element | null = props.node;
    watch(
      () => props.node,
      (node) => {
        if (node !== target) {
          target = node;
          if (node) {
            placements.value += 1;
          }
        }
      }
    );

    return () => {
      const { kind, label, tone } = props;
      return (
        <div
          aria-hidden="true"
          class="dt-outline"
          data-kind={kind}
          data-tone={tone}
          ref={boxRef}
        >
          <span class="dt-outline-ring" key={placements.value} />
          {label && <span class="dt-outline-label">{label()}</span>}
          {tone === "resolved" && (
            <span class="dt-outline-mark" {...attached(presence)}>
              <CheckIcon />
            </span>
          )}
        </div>
      );
    };
  }
);
