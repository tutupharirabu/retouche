import { computed, shallowRef, type ComputedRef } from "vue";
import { z } from "zod";

import {
  type StoredPreference,
  useStoredPreference,
} from "../shell/stored-preference";

const STORED_PANEL: StoredPreference<{ isOpen: boolean }> = {
  fallback: { isOpen: false },
  key: "tiksara-panel",
  kind: "session",
  schema: z.object({ isOpen: z.boolean() }),
};

export interface PanelOpening {
  close: () => void;
  isOpen: boolean;
  /** Open since the last page rather than by a press on this one. */
  isRestored: boolean;
  open: () => void;
}

export function useStoredOpen(): ComputedRef<PanelOpening> {
  const panel = useStoredPreference(STORED_PANEL);
  const isRestored = shallowRef(panel.value.isOpen);
  const close = (): void => {
    panel.value = { isOpen: false };
    isRestored.value = false;
  };
  const open = (): void => {
    panel.value = { isOpen: true };
  };
  return computed<PanelOpening>(() => ({
    close,
    isOpen: panel.value.isOpen,
    isRestored: isRestored.value,
    open,
  }));
}
