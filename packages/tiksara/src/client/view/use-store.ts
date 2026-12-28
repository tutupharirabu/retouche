import { computed, type ComputedRef, shallowRef } from "vue";

import { afterRender } from "./after-render";

/**
 * What `read` returns, read again whenever `subscribe` reports a change, or a ref `read` uses does.
 * A `store` that can be replaced is subscribed to again.
 */
export function useStore<Value>(
  subscribe: (onChange: () => void) => () => void,
  read: () => Value,
  store?: () => object
): ComputedRef<Value> {
  const changes = shallowRef(0);
  const readAfter = (_changes: number) => read();
  const refresh = () => {
    changes.value += 1;
  };
  afterRender(
    () => [store?.()],
    () => {
      refresh();
      return subscribe(refresh);
    }
  );
  return computed(() => readAfter(changes.value));
}
