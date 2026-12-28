import { isTextField } from "../../picker/aim/keyboard";

/** Hears the keys pressed in the overlay, outside its fields and without a modifier. `onKey` tells whether it used one. */
export function plainKeys(
  onKey: (event: KeyboardEvent) => boolean
): (root: HTMLElement) => () => void {
  const onKeyDown = (event: KeyboardEvent) => {
    const hasModifier = event.altKey || event.ctrlKey || event.metaKey;
    if (
      hasModifier ||
      event.isComposing ||
      isTextField(event.composedPath()[0])
    ) {
      return;
    }
    if (onKey(event)) {
      event.preventDefault();
    }
  };
  return (root) => {
    root.addEventListener("keydown", onKeyDown);
    return () => {
      root.removeEventListener("keydown", onKeyDown);
    };
  };
}
