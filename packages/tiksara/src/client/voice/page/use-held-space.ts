import { computed, shallowRef, type ComputedRef } from "vue";

import { isTextField } from "../../picker/aim/keyboard";
import { afterRender } from "../../view/after-render";

const TYPED_INPUTS = new Set([
  "email",
  "number",
  "password",
  "search",
  "tel",
  "text",
  "url",
]);

function takesSpace(target: EventTarget | null | undefined): boolean {
  if (target instanceof HTMLInputElement) {
    return TYPED_INPUTS.has(target.type);
  }
  return target instanceof HTMLSelectElement || isTextField(target);
}

function typesSpace(event: KeyboardEvent): boolean {
  return (
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.isComposing ||
    takesSpace(event.composedPath()[0])
  );
}

export function useHeldSpace(isActive: () => boolean): ComputedRef<boolean> {
  const isHeld = shallowRef(false);
  const onKey = (event: KeyboardEvent) => {
    if (event.key !== " ") {
      return;
    }
    if (event.type === "keyup") {
      isHeld.value = false;
    }
    if (typesSpace(event)) {
      return;
    }
    event.preventDefault();
    if (event.type === "keydown") {
      isHeld.value = true;
    }
  };
  const release = () => {
    isHeld.value = false;
  };
  afterRender(
    () => [isActive()],
    ([active]) => {
      if (!active) {
        return;
      }
      window.addEventListener("keydown", onKey, true);
      window.addEventListener("keyup", onKey, true);
      window.addEventListener("blur", release);
      document.addEventListener("visibilitychange", release);
      return () => {
        window.removeEventListener("keydown", onKey, true);
        window.removeEventListener("keyup", onKey, true);
        window.removeEventListener("blur", release);
        document.removeEventListener("visibilitychange", release);
        isHeld.value = false;
      };
    }
  );
  return computed(() => isActive() && isHeld.value);
}
