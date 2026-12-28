import {
  type BoundFunctions,
  type EventType,
  fireEvent as fire,
  getQueriesForElement,
  type queries,
} from "@testing-library/dom";
import { afterEach } from "vitest";
import {
  type App,
  createApp,
  nextTick,
  shallowRef,
  type VNodeChild,
} from "vue";

export {
  createEvent,
  getDefaultNormalizer,
  type MatcherFunction,
  screen,
  waitFor,
  within,
} from "@testing-library/dom";

type Draw = () => VNodeChild;
type EventInit = Parameters<(typeof fire)["click"]>[1];
type Fire = (
  target: Element | Window | Document,
  init?: EventInit
) => Promise<boolean>;

export interface RenderResult extends BoundFunctions<typeof queries> {
  container: HTMLElement;
  rerender: (draw: Draw) => Promise<void>;
  unmount: () => void;
}

const mounted = new Map<App, HTMLElement>();

/** Runs `change`, then waits until Vue has drawn what came of it. */
export async function act<Result>(
  change: () => Promise<Result> | Result
): Promise<Result> {
  const result = await change();
  await nextTick();
  return result;
}

function firing(...types: EventType[]): Fire {
  return async (target, init) =>
    await act(() => {
      const wentThrough = types.map((type) => fire[type](target, init));
      return wentThrough.every(Boolean);
    });
}

const pressed = firing("click");

// A real press never reaches a disabled button, while a made-up event does.
async function click(target: Element, init?: EventInit): Promise<boolean> {
  return target.matches(":disabled") ? false : await pressed(target, init);
}

/** Fires what the browser would, and waits until Vue has drawn. Always await it. */
export const fireEvent = Object.assign(
  async (target: Element | Window | Document, event: Event) =>
    await act(() => fire(target, event)),
  {
    // Fields listen to `input`, selects and checkboxes to `change`.
    change: firing("input", "change"),
    blur: firing("focusOut", "blur"),
    click,
    doubleClick: firing("doubleClick"),
    focus: firing("focusIn", "focus"),
    keyDown: firing("keyDown"),
    keyUp: firing("keyUp"),
    lostPointerCapture: firing("lostPointerCapture"),
    mouseEnter: firing("mouseOver", "mouseEnter"),
    mouseUp: firing("mouseUp"),
    pointerDown: firing("pointerDown"),
    pointerEnter: firing("pointerOver", "pointerEnter"),
    pointerLeave: firing("pointerOut", "pointerLeave"),
    pointerMove: firing("pointerMove"),
    pointerOut: firing("pointerOut"),
    pointerOver: firing("pointerOver"),
    pointerUp: firing("pointerUp"),
    scroll: firing("scroll"),
    touchMove: firing("touchMove"),
    touchStart: firing("touchStart"),
    transitionEnd: firing("transitionEnd"),
    wheel: firing("wheel"),
  }
);

function unmount(app: App): void {
  app.unmount();
  mounted.get(app)?.remove();
  mounted.delete(app);
}

export function cleanup(): void {
  for (const app of mounted.keys()) {
    unmount(app);
  }
}

afterEach(cleanup);

/** Mounts `draw` in an app of its own. What it draws at once is on the page when this returns. */
export function render(
  draw: Draw,
  {
    container = document.createElement("div"),
  }: { container?: HTMLElement } = {}
): RenderResult {
  const drawn = shallowRef(draw);
  const app = createApp({ name: "TestPage", render: () => drawn.value() });
  document.body.append(container);
  mounted.set(app, container);
  app.mount(container);
  return {
    ...getQueriesForElement(document.body),
    container,
    rerender: async (next) => {
      await act(() => {
        drawn.value = next;
      });
    },
    unmount: () => {
      unmount(app);
    },
  };
}

interface HookResult<Result> {
  result: Result;
  unmount: () => void;
}

/** Runs a composable in a component of its own. */
export function renderHook<Result>(use: () => Result): HookResult<Result> {
  const results: Result[] = [];
  const app = createApp({
    setup: () => {
      results.push(use());
      return () => null;
    },
  });
  const container = document.createElement("div");
  mounted.set(app, container);
  app.mount(container);
  const [result] = results;
  if (result === undefined) {
    throw new Error("The composable returned nothing");
  }
  return {
    result,
    unmount: () => {
      unmount(app);
    },
  };
}
