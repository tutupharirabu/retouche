import { presence } from "../motion/presence";
import { DotsIcon, PinIcon } from "../shell/icons";
import { ThemeToggle } from "../theme/theme-toggle";
import type { ThemeChoice } from "../theme/use-theme";
import { attached } from "../view/attached";
import { view } from "../view/view";

interface DotsToggleProps {
  areShown: boolean;
  onToggle: () => void;
}

export const DotsToggle = view<DotsToggleProps>(
  "DotsToggle",
  { areShown: null, onToggle: null },
  (props) => () => (
    <button
      aria-label="Override dots"
      aria-pressed={props.areShown}
      class="icon-btn"
      onClick={props.onToggle}
      title={props.areShown ? "Hide override dots" : "Show override dots"}
      type="button"
    >
      <DotsIcon />
    </button>
  )
);

interface PinToggleProps {
  isPinned: boolean;
  onToggle: () => void;
}

export const PinToggle = view<PinToggleProps>(
  "PinToggle",
  { isPinned: null, onToggle: null },
  (props) => () => (
    <button
      aria-label="Pin beside the page"
      aria-pressed={props.isPinned}
      class="icon-btn dt-pin"
      onClick={props.onToggle}
      title={props.isPinned ? "Float over the page" : "Pin beside the page"}
      type="button"
    >
      <PinIcon />
    </button>
  )
);

interface PanelFootProps {
  areDotsShown: boolean;
  hasConfig: boolean;
  isPinned: boolean;
  onToggleDots: () => void;
  onTogglePin: () => void;
  theme: ThemeChoice;
}

export const PanelFoot = view<PanelFootProps>(
  "PanelFoot",
  {
    areDotsShown: null,
    hasConfig: null,
    isPinned: null,
    onToggleDots: null,
    onTogglePin: null,
    theme: null,
  },
  (props) => () => (
    <footer class="dt-foot" {...attached(presence)}>
      <div class="dt-foot-bar">
        <div class="dt-foot-start">
          <PinToggle isPinned={props.isPinned} onToggle={props.onTogglePin} />
        </div>
        <div class="dt-foot-end">
          {props.hasConfig && (
            <DotsToggle
              areShown={props.areDotsShown}
              onToggle={props.onToggleDots}
            />
          )}
          <ThemeToggle {...props.theme} />
        </div>
      </div>
    </footer>
  )
);
