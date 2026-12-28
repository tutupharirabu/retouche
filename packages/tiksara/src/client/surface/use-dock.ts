import { computed, nextTick, type ComputedRef } from "vue";
import { z } from "zod";

import { EASE_MORPH } from "../../theme";
import {
  type StoredPreference,
  useStoredPreference,
} from "../shell/stored-preference";
import { WIDGET_MARKER } from "../shell/widget-events";
import { REDUCED_MOTION } from "../styles/tokens";
import { afterRender } from "../view/after-render";
import {
  clampPanelWidth,
  EDGES,
  SNAP_MS,
  PANEL_WIDTH,
  PANEL_WIDTH_VAR,
  PIN_MIN_VIEWPORT,
  type Placement,
  pinnedWidth,
  SHEET_DETENTS,
  SHEET_HEIGHT_VAR,
  sheetHeight,
  type SheetDetent,
  type Side,
  SIDES,
  SURFACE_GAP,
} from "./dock-geometry";

const PINNED_ATTRIBUTE = "data-tiksara-pinned";
const SHEET_ATTRIBUTE = "data-tiksara-sheet";
const SHEET_ROOM = `calc(var(${SHEET_HEIGHT_VAR}) + ${SURFACE_GAP}px)`;
const WIDE_SCREEN = `(min-width: ${PIN_MIN_VIEWPORT}px)`;
const PAGE_SLIDE = "tiksara-page-slide";
const SLIDING = `html:active-view-transition-type(${PAGE_SLIDE})`;
const SLIDE = `${SNAP_MS}ms ${EASE_MORPH} both`;
const PAGE_STYLES = `@media ${WIDE_SCREEN} {
  html[${PINNED_ATTRIBUTE}="left"] { margin-left: ${pinnedWidth("100%")} !important; scroll-padding-left: ${pinnedWidth("100vw")}; }
  html[${PINNED_ATTRIBUTE}="right"] { margin-right: ${pinnedWidth("100%")} !important; scroll-padding-right: ${pinnedWidth("100vw")}; }
  @keyframes tiksara-page-out { to { translate: var(--tiksara-shift) 0; } }
  @keyframes tiksara-page-in { from { translate: calc(-1 * var(--tiksara-shift)) 0; } }
  ${SLIDING} [${WIDGET_MARKER}]::part(surface) { view-transition-name: tiksara-surface; }
  html[${PINNED_ATTRIBUTE}="left"]:active-view-transition-type(${PAGE_SLIDE})::view-transition-image-pair(root) { --tiksara-shift: ${pinnedWidth("100vw")}; }
  html[${PINNED_ATTRIBUTE}="right"]:active-view-transition-type(${PAGE_SLIDE})::view-transition-image-pair(root) { --tiksara-shift: calc(-1 * ${pinnedWidth("100vw")}); }
  ${SLIDING}::view-transition-old(root) { animation: tiksara-page-out ${SLIDE}; mix-blend-mode: normal; }
  ${SLIDING}::view-transition-new(root) { animation: tiksara-page-in ${SLIDE}; mix-blend-mode: normal; }
  ${SLIDING}::view-transition-group(tiksara-surface), ${SLIDING}::view-transition-new(tiksara-surface) { animation: none; }
  ${SLIDING}::view-transition-old(tiksara-surface) { display: none; }
}
@media not ${WIDE_SCREEN} {
  html[${SHEET_ATTRIBUTE}="bottom"] { margin-bottom: var(${SHEET_HEIGHT_VAR}) !important; scroll-padding-bottom: ${SHEET_ROOM}; }
  html[${SHEET_ATTRIBUTE}="top"] { margin-top: var(${SHEET_HEIGHT_VAR}) !important; scroll-padding-top: ${SHEET_ROOM}; }
}`;

const storedDock = z.object({
  edge: z.enum(EDGES),
  isCentered: z.boolean().default(false),
  isPinned: z.boolean(),
  sheet: z.enum(SHEET_DETENTS).default("half"),
  side: z.enum(SIDES),
  width: z.number().min(PANEL_WIDTH.min).max(PANEL_WIDTH.max),
});
type StoredDock = z.infer<typeof storedDock>;

export interface Dock extends StoredDock {
  fitSheet: (sheet: SheetDetent) => void;
  moveTo: (placement: Partial<Placement>) => void;
  previewSheet: (share: number) => void;
  previewWidth: (width: number) => void;
  resizeTo: (width: number) => void;
  roomSide: Side | null;
  togglePin: () => void;
}

const STORED_DOCK: StoredPreference<StoredDock> = {
  fallback: {
    edge: "top",
    isCentered: true,
    isPinned: true,
    sheet: "half",
    side: "left",
    width: PANEL_WIDTH.default,
  },
  key: "tiksara-dock",
  kind: "local",
  schema: storedDock,
};

function showPanelWidth(width: number): void {
  document.documentElement.style.setProperty(PANEL_WIDTH_VAR, `${width}px`);
}

function showSheetHeight(height: string): void {
  document.documentElement.style.setProperty(SHEET_HEIGHT_VAR, height);
}

function previewSheet(share: number): void {
  showSheetHeight(`${share * 100}dvh`);
}

function usePageAttribute(name: string, read: () => string | null): void {
  afterRender(
    () => [read()],
    ([value]) => {
      if (value === null) {
        return;
      }
      const page = document.documentElement;
      page.setAttribute(name, value);
      return () => {
        page.removeAttribute(name);
      };
    }
  );
}

async function playSlide(update: () => void): Promise<void> {
  const { ready } = document.startViewTransition({
    types: [PAGE_SLIDE],
    update: async () => {
      update();
      await nextTick();
    },
  });
  try {
    await ready;
  } catch {
    // A hidden tab or a repeated `view-transition-name` on the page skips the slide. The update still ran, and
    // left unhandled the skip would open the app's error overlay.
  }
}

export function slidePage(update: () => void): void {
  const canSlide =
    "ViewTransition" in window &&
    "types" in ViewTransition.prototype &&
    matchMedia(WIDE_SCREEN).matches &&
    !matchMedia(REDUCED_MOTION).matches;
  if (!canSlide) {
    update();
    return;
  }
  void playSlide(update);
}

interface PageRoomOptions {
  dock: StoredDock;
  isOpen: boolean;
  roomSide: Side | null;
}

function usePageRoom(options: () => PageRoomOptions): void {
  afterRender(
    () => [],
    () => {
      const style = document.createElement("style");
      style.textContent = PAGE_STYLES;
      document.head.append(style);
      return () => {
        style.remove();
      };
    }
  );

  afterRender(
    () => [options().dock.width],
    ([width]) => {
      showPanelWidth(width);
      return () => {
        document.documentElement.style.removeProperty(PANEL_WIDTH_VAR);
      };
    }
  );

  afterRender(
    () => [options().dock.sheet],
    ([sheet]) => {
      showSheetHeight(sheetHeight(sheet));
      return () => {
        document.documentElement.style.removeProperty(SHEET_HEIGHT_VAR);
      };
    }
  );

  usePageAttribute(PINNED_ATTRIBUTE, () => options().roomSide);
  usePageAttribute(SHEET_ATTRIBUTE, () => {
    const { dock, isOpen } = options();
    return isOpen ? dock.edge : null;
  });
}

export function useDock(isOpen: () => boolean): ComputedRef<Dock> {
  const stored = useStoredPreference(STORED_DOCK);
  const roomSide = computed<Side | null>(() =>
    isOpen() && stored.value.isPinned ? stored.value.side : null
  );
  usePageRoom(() => ({
    dock: stored.value,
    isOpen: isOpen(),
    roomSide: roomSide.value,
  }));

  const fitSheet = (sheet: SheetDetent): void => {
    showSheetHeight(sheetHeight(sheet));
    stored.value = { ...stored.value, sheet };
  };
  const moveTo = (placement: Partial<Placement>): void => {
    stored.value = { ...stored.value, ...placement };
  };
  const resizeTo = (width: number): void => {
    stored.value = { ...stored.value, width: clampPanelWidth(width) };
  };
  const togglePin = (): void => {
    stored.value = { ...stored.value, isPinned: !stored.value.isPinned };
  };

  return computed<Dock>(() => ({
    ...stored.value,
    fitSheet,
    moveTo,
    previewSheet,
    previewWidth: showPanelWidth,
    resizeTo,
    roomSide: roomSide.value,
    togglePin,
  }));
}
