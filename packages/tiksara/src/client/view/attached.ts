import type { VNode } from "vue";

type Cleanup = () => void;
export type Attach =
  | ((element: HTMLElement) => Cleanup | undefined)
  | ((element: HTMLElement) => void);

export interface ElementHooks {
  onVnodeBeforeUnmount: (vnode: VNode) => void;
  onVnodeMounted: (vnode: VNode) => void;
}

const cleanups = new WeakMap<HTMLElement, Cleanup[]>();

/**
 * Hooks to spread on an element: each `attach` runs once it is on the page, and what it returns runs
 * while the element is still there, right before it leaves.
 */
export function attached(...attaches: Attach[]): ElementHooks {
  return {
    onVnodeBeforeUnmount: ({ el }) => {
      if (el instanceof HTMLElement) {
        for (const cleanup of cleanups.get(el) ?? []) {
          cleanup();
        }
        cleanups.delete(el);
      }
    },
    onVnodeMounted: ({ el }) => {
      if (el instanceof HTMLElement) {
        cleanups.set(
          el,
          attaches.flatMap((attach) => attach(el) ?? [])
        );
      }
    },
  };
}
