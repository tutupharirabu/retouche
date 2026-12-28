import { ThemeIcon } from "../shell/icons";
import { view } from "../view/view";
import type { ThemeChoice } from "./use-theme";

export const ThemeToggle = view<ThemeChoice>(
  "ThemeToggle",
  { theme: null, toggle: null },
  (props) => () => {
    const { theme, toggle } = props;
    const isDark = theme === "dark";
    return (
      <button
        aria-label="Dark theme"
        aria-pressed={isDark}
        class="icon-btn"
        onClick={toggle}
        title={isDark ? "Switch to light theme" : "Switch to dark theme"}
        type="button"
      >
        <ThemeIcon />
      </button>
    );
  }
);
