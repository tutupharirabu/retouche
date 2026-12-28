import { presence } from "../motion/presence";
import { DotsIcon, PinIcon } from "../shell/icons";
import { ThemeToggle } from "../theme/theme-toggle";
import type { ThemeChoice } from "../theme/use-theme";

export function DotsToggle({
  areShown,
  onToggle,
}: {
  areShown: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      aria-label="Override dots"
      aria-pressed={areShown}
      className="icon-btn"
      onClick={onToggle}
      title={areShown ? "Hide override dots" : "Show override dots"}
      type="button"
    >
      <DotsIcon />
    </button>
  );
}

export function PinToggle({
  isPinned,
  onToggle,
}: {
  isPinned: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      aria-label="Pin beside the page"
      aria-pressed={isPinned}
      className="icon-btn dt-pin"
      onClick={onToggle}
      title={isPinned ? "Float over the page" : "Pin beside the page"}
      type="button"
    >
      <PinIcon />
    </button>
  );
}

export function PanelFoot({
  areDotsShown,
  hasConfig,
  isPinned,
  onToggleDots,
  onTogglePin,
  theme,
}: {
  areDotsShown: boolean;
  hasConfig: boolean;
  isPinned: boolean;
  onToggleDots: () => void;
  onTogglePin: () => void;
  theme: ThemeChoice;
}) {
  return (
    <footer className="dt-foot" ref={presence}>
      <div className="dt-foot-bar">
        <div className="dt-foot-start">
          <PinToggle isPinned={isPinned} onToggle={onTogglePin} />
        </div>
        <div className="dt-foot-end">
          {hasConfig && (
            <DotsToggle areShown={areDotsShown} onToggle={onToggleDots} />
          )}
          <ThemeToggle {...theme} />
        </div>
      </div>
    </footer>
  );
}
