import type { Dock } from "../../surface/use-dock";
import { view } from "../../view/view";

interface TrayDockProps {
  dock: Dock;
  isPanelOpen: boolean;
}

/** Where a tray stands at the bottom of the screen, clear of the bar and the panel. */
export const TrayDock = view<TrayDockProps>(
  "TrayDock",
  { dock: null, isPanelOpen: null },
  (props, { slots }) =>
    () => (
      <div
        class="dt-tray-dock"
        data-bar-centered={props.dock.isCentered}
        data-bar-edge={props.dock.edge}
        data-panel={props.isPanelOpen ? props.dock.side : "none"}
        data-pinned={props.dock.isPinned}
      >
        {slots.default?.()}
      </div>
    )
);

/** How to pick an element. `children` are the keys only one of the pickers has. */
export const AimHint = view<Record<string, never>>(
  "AimHint",
  {},
  (_props, { slots }) =>
    () => (
      <span class="dt-tray-hint">
        <span class="dt-tray-touch">Tap an element to add a note</span>
        <span class="dt-tray-keys">
          <kbd>Tab</kbd>
          <kbd>↑↓</kbd> aim <kbd>↵</kbd> note {slots.default?.()}
          <kbd>Esc</kbd> done
        </span>
      </span>
    )
);

interface NoteCountProps {
  count: number;
}

export const NoteCount = view<NoteCountProps>(
  "NoteCount",
  { count: null },
  (props) => () => (
    <span class="dt-tray-count">
      <span class="dt-tray-num" key={props.count}>
        {props.count}
      </span>
      {props.count === 1 ? "note" : "notes"}
    </span>
  )
);
