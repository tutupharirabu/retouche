import { computed, type ComputedRef } from "vue";
import { z } from "zod";

import { THEMES, type Theme } from "../../theme";
import {
  type StoredPreference,
  useStoredPreference,
} from "../shell/stored-preference";
import { useStore } from "../view/use-store";
import { pageTheme, watchPageTheme } from "./page-theme";

export interface ThemeChoice {
  theme: Theme;
  toggle: () => void;
}

const CHOSEN_THEME: StoredPreference<Theme | null> = {
  fallback: null,
  key: "tiksara-theme",
  kind: "local",
  schema: z.enum(THEMES).nullable(),
};

let seenTheme: Theme | null = null;

function watchTheme(onChange: () => void): () => void {
  seenTheme = pageTheme();
  return watchPageTheme(() => {
    seenTheme = pageTheme();
    onChange();
  });
}

function currentTheme(): Theme {
  seenTheme ??= pageTheme();
  return seenTheme;
}

export function useTheme(): ComputedRef<ThemeChoice> {
  const page = useStore(watchTheme, currentTheme);
  const chosen = useStoredPreference(CHOSEN_THEME);
  const theme = computed<Theme>(() => chosen.value ?? page.value);
  const toggle = (): void => {
    const next = theme.value === "dark" ? "light" : "dark";
    chosen.value = next === page.value ? null : next;
  };
  return computed<ThemeChoice>(() => ({
    theme: theme.value,
    toggle,
  }));
}
