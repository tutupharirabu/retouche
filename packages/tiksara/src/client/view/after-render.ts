import { onBeforeUnmount, onMounted, watch } from "vue";

type Cleanup = () => void;
type Effect<Values> =
  | ((values: Values) => Cleanup | undefined)
  | ((values: Values) => void);

function isSame(
  before: readonly unknown[],
  after: readonly unknown[]
): boolean {
  return after.every((value, index) => Object.is(value, before[index]));
}

/**
 * Runs `effect` once the component is on the page, then after each render that changes one of `deps`.
 * What it returns runs before the next one, and when the component leaves.
 */
export function afterRender<const Deps extends readonly unknown[]>(
  deps: () => Deps,
  effect: Effect<Deps>
): void {
  let seen: Deps | null = null;
  let cleanup: Cleanup | undefined;
  const stop = () => {
    cleanup?.();
    cleanup = undefined;
  };
  onMounted(() => {
    watch(
      deps,
      (values) => {
        if (seen && isSame(seen, values)) {
          return;
        }
        seen = values;
        stop();
        cleanup = effect(values) ?? undefined;
      },
      { flush: "post", immediate: true }
    );
  });
  onBeforeUnmount(stop);
}
