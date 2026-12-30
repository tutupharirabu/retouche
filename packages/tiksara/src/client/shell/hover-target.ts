import { computed, shallowRef, type ComputedRef, type Ref } from "vue";

interface HoverTargetProps {
  onFocusin: () => void;
  onFocusout: () => void;
  onPointerout: (event: PointerEvent) => void;
  onPointerover: () => void;
}

export function hoverTarget(
  onChange: (isHovered: boolean) => void
): HoverTargetProps {
  return {
    onFocusin: () => {
      onChange(true);
    },
    onFocusout: () => {
      onChange(false);
    },
    onPointerout: (event) => {
      const next = event.relatedTarget;
      const current = event.currentTarget;
      if (
        !(
          current instanceof HTMLElement &&
          next instanceof Node &&
          current.contains(next)
        )
      ) {
        onChange(false);
      }
    },
    onPointerover: () => {
      onChange(true);
    },
  };
}

export function useHeldWhileHovered<T>(
  current: () => T,
  onChange?: (isHovered: boolean) => void
): [ComputedRef<T>, HoverTargetProps] {
  const held: Ref<T | null> = shallowRef<T | null>(null);
  const target = hoverTarget((isHovered) => {
    held.value = isHovered ? (held.value ?? current()) : null;
    onChange?.(isHovered);
  });
  return [computed(() => held.value ?? current()), target];
}
