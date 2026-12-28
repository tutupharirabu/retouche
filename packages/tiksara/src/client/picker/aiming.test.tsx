import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { ENDPOINTS } from "../../protocol";
import Layer from "../layer";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "../testing/dom";
import {
  config,
  giveElementsSize,
  overlay,
  pickButton,
  pointAt,
  serveDevRoute,
  writtenAt,
} from "../testing/layer-page";
import { view } from "../view/view";

const PICK_NAME = /pick/i;
const AREA_PX = 100;
const CONTENT_PX = 300;

beforeAll(() => {
  giveElementsSize();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  localStorage.clear();
  sessionStorage.clear();
});

const Free = view("Free", {}, () => () => (
  <li class="plan" {...writtenAt(20)}>
    Free
  </li>
));

const Pro = view("Pro", {}, () => () => (
  <li class="plan" {...writtenAt(24)}>
    <strong class="pro" {...writtenAt(25)}>
      Pro
    </strong>
  </li>
));

const Team = view("Team", {}, () => () => (
  <li class="plan" {...writtenAt(30)}>
    Team
  </li>
));

const Hidden = view("Hidden", {}, () => () => (
  <li style={{ visibility: "hidden" }} {...writtenAt(34)}>
    Soon
  </li>
));

const Boxless = view("Boxless", {}, (_props, { slots }) => () => (
  <div class="boxless" {...writtenAt(39)}>
    {slots.default?.()}
  </div>
));

interface PlansProps {
  hasHidden?: boolean;
  hasPro?: boolean;
  isWrapped?: boolean;
}

const Plans = view<PlansProps>(
  "Plans",
  { hasHidden: null, hasPro: null, isWrapped: null },
  (props) => () => {
    const hasHidden = props.hasHidden ?? false;
    const hasPro = props.hasPro ?? true;
    const isWrapped = props.isWrapped ?? false;
    const plans = [
      <Free key="free" {...writtenAt(52)} />,
      hasHidden && <Hidden key="hidden" {...writtenAt(53)} />,
      hasPro && <Pro key="pro" {...writtenAt(54)} />,
      <Team key="team" {...writtenAt(55)} />,
    ];
    return (
      <ul class="plans" {...writtenAt(47)}>
        {isWrapped
          ? plans.map((each, index) => (
              <Boxless key={index} {...writtenAt(58)}>
                {each}
              </Boxless>
            ))
          : plans}
      </ul>
    );
  }
);

const Pricing = view<PlansProps>(
  "Pricing",
  { hasHidden: null, hasPro: null, isWrapped: null },
  (props) => () => (
    <>
      <Plans {...props} {...writtenAt(65)} />
      <Layer config={config} />
    </>
  )
);

function hideBoxless(): void {
  for (const wrapper of document.querySelectorAll(".boxless")) {
    Object.defineProperty(wrapper, "getBoundingClientRect", {
      configurable: true,
      value: () => new DOMRect(),
    });
  }
}

async function startPicking(props: PlansProps = {}): Promise<{
  layer: HTMLElement;
  rerender: (props: PlansProps) => Promise<void>;
}> {
  const page = render(() => <Pricing {...props} />);
  const panel = await waitFor(overlay);
  await fireEvent.click(pickButton(panel));
  return {
    layer: within(panel).getByRole("application", { name: PICK_NAME }),
    rerender: async (next) => {
      await page.rerender(() => <Pricing {...next} />);
    },
  };
}

function aimed(layer: HTMLElement): string {
  return layer.querySelector("[aria-live]")?.textContent ?? "";
}

async function hover(layer: HTMLElement, element: Element): Promise<void> {
  pointAt(element);
  await fireEvent.pointerMove(layer, { clientX: 10, clientY: 10 });
}

async function press(
  layer: HTMLElement,
  key: string,
  shiftKey = false
): Promise<string> {
  await fireEvent.keyDown(layer, { key, shiftKey });
  return aimed(layer);
}

function plan(name: string): HTMLElement {
  const item = screen.getByText(name).closest("li");
  if (!item) {
    throw new TypeError(`No plan named ${name}`);
  }
  return item;
}

describe("climbing and coming back down with the arrows", () => {
  it("goes back down the path it climbed, not to the first child", async () => {
    const { layer } = await startPicking();
    await hover(layer, screen.getByText("Pro"));

    await expect(press(layer, "ArrowUp")).resolves.toBe("Pro li");
    await expect(press(layer, "ArrowUp")).resolves.toBe("Plans ul");
    await expect(press(layer, "ArrowDown")).resolves.toBe("Pro li");
    await expect(press(layer, "ArrowDown")).resolves.toBe("Pro strong");
  });

  it("remembers the sibling it left a level from", async () => {
    const { layer } = await startPicking();
    await hover(layer, plan("Free"));

    await press(layer, "ArrowRight");
    await press(layer, "ArrowRight");
    await press(layer, "ArrowUp");

    await expect(press(layer, "ArrowDown")).resolves.toBe("Team li");
  });

  it("goes to the first child of an element it has not been inside", async () => {
    const { layer } = await startPicking();
    await hover(layer, screen.getByRole("list"));

    await expect(press(layer, "ArrowDown")).resolves.toBe("Free li");
  });

  it("goes to the first child when the one it came from left the page", async () => {
    const { layer, rerender } = await startPicking();
    await hover(layer, plan("Pro"));
    await press(layer, "ArrowUp");

    await rerender({ hasPro: false });

    await expect(press(layer, "ArrowDown")).resolves.toBe("Free li");
  });
});

describe("stepping between siblings", () => {
  it("steps right and left, wrapping around at the ends", async () => {
    const { layer } = await startPicking();
    await hover(layer, plan("Free"));

    await expect(press(layer, "ArrowRight")).resolves.toBe("Pro li");
    await expect(press(layer, "ArrowRight")).resolves.toBe("Team li");
    await expect(press(layer, "ArrowRight")).resolves.toBe("Free li");
    await expect(press(layer, "ArrowLeft")).resolves.toBe("Team li");
  });

  it("reaches siblings and children kept in wrappers that draw no box", async () => {
    const { layer } = await startPicking({ isWrapped: true });
    hideBoxless();
    await hover(layer, screen.getByRole("list"));

    await expect(press(layer, "ArrowDown")).resolves.toBe("Free li");
    await expect(press(layer, "ArrowRight")).resolves.toBe("Pro li");
    await expect(press(layer, "ArrowUp")).resolves.toBe("Plans ul");
  });

  it("skips elements hidden on the page", async () => {
    const { layer } = await startPicking({ hasHidden: true });
    await hover(layer, plan("Free"));

    await expect(press(layer, "ArrowRight")).resolves.toBe("Pro li");
  });
});

describe("walking the page in order with Tab", () => {
  it("goes through every element in page order and back with Shift", async () => {
    const { layer } = await startPicking();
    await hover(layer, plan("Free"));

    await expect(press(layer, "Tab")).resolves.toBe("Pro li");
    await expect(press(layer, "Tab")).resolves.toBe("Pro strong");
    await expect(press(layer, "Tab", true)).resolves.toBe("Pro li");
  });
});

describe("where the keyboard starts", () => {
  it("starts from the element the pointer last aimed at after it leaves the page", async () => {
    const { layer } = await startPicking();
    await hover(layer, screen.getByText("Pro"));
    await fireEvent.pointerLeave(layer, { pointerType: "mouse" });
    expect(aimed(layer)).toBe("");

    await expect(press(layer, "ArrowUp")).resolves.toBe("Pro li");
  });
});

describe("the label beside the aimed element", () => {
  afterEach(() => {
    const page = document.documentElement;
    page.removeAttribute("style");
    Reflect.deleteProperty(page, "clientHeight");
    Reflect.deleteProperty(page, "clientWidth");
  });

  it("keeps clear of a panel or sheet covering the edges it would run into", async () => {
    const page = document.documentElement;
    Object.defineProperties(page, {
      clientHeight: { configurable: true, value: 800 },
      clientWidth: { configurable: true, value: 1000 },
    });
    page.style.scrollPaddingRight = "400px";
    page.style.scrollPaddingTop = "200px";
    const { layer } = await startPicking();
    Object.defineProperty(plan("Team"), "getBoundingClientRect", {
      configurable: true,
      value: () => new DOMRect(500, 210, 80, 20),
    });

    await hover(layer, plan("Team"));

    await waitFor(() => {
      const outline = layer.querySelector<HTMLElement>('[data-kind="pick"]');
      expect(outline?.dataset.labelAlign).toBe("end");
      expect(outline?.dataset.label).toBe("below");
    });
  });
});

describe("scrolling while aiming", () => {
  it("aims at what comes under a resting pointer as the page scrolls", async () => {
    const { layer } = await startPicking();
    await hover(layer, plan("Free"));

    pointAt(plan("Team"));
    await fireEvent.scroll(window);

    expect(aimed(layer)).toBe("Team li");
  });

  it("keeps the keyboard's aim when the page scrolls", async () => {
    const { layer } = await startPicking();
    await hover(layer, plan("Free"));
    await press(layer, "ArrowRight");

    pointAt(plan("Team"));
    await fireEvent.scroll(window);

    expect(aimed(layer)).toBe("Pro li");
  });
});

interface ScrollArea {
  left: number;
  top: number;
}

function makeScrollArea(
  element: HTMLElement,
  overflow: { x: string; y: string }
): ScrollArea {
  const position = { left: 0, top: 0 };
  const end = CONTENT_PX - AREA_PX;
  element.style.overflowX = overflow.x;
  element.style.overflowY = overflow.y;
  const sizes = {
    clientHeight: AREA_PX,
    clientWidth: AREA_PX,
    scrollHeight: CONTENT_PX,
    scrollWidth: CONTENT_PX,
  };
  for (const [name, value] of Object.entries(sizes)) {
    Object.defineProperty(element, name, { configurable: true, value });
  }
  Object.defineProperty(element, "scrollLeft", { get: () => position.left });
  Object.defineProperty(element, "scrollTop", { get: () => position.top });
  Object.defineProperty(element, "scrollBy", {
    value: ({ left = 0, top = 0 }: ScrollToOptions) => {
      position.left = Math.min(Math.max(position.left + left, 0), end);
      position.top = Math.min(Math.max(position.top + top, 0), end);
    },
  });
  return position;
}

describe("wheeling over the page while picking", () => {
  it("scrolls the scroll area under the pointer", async () => {
    const { layer } = await startPicking();
    const area = makeScrollArea(screen.getByRole("list"), {
      x: "hidden",
      y: "auto",
    });
    pointAt(plan("Pro"));

    const isLeftToPage = await fireEvent.wheel(layer, { deltaY: 40 });

    expect(area.top).toBe(40);
    expect(isLeftToPage).toBeFalsy();
  });

  it("hands the wheel back to the page once the area reaches its end", async () => {
    const { layer } = await startPicking();
    const area = makeScrollArea(screen.getByRole("list"), {
      x: "hidden",
      y: "auto",
    });
    area.top = CONTENT_PX - AREA_PX;
    pointAt(plan("Pro"));

    await expect(fireEvent.wheel(layer, { deltaY: 40 })).resolves.toBeTruthy();
  });

  it("leaves a mostly vertical swipe to the page over an area that only scrolls sideways", async () => {
    const { layer } = await startPicking();
    const area = makeScrollArea(screen.getByRole("list"), {
      x: "auto",
      y: "hidden",
    });
    pointAt(plan("Pro"));

    const isLeftToPage = await fireEvent.wheel(layer, {
      deltaX: 3,
      deltaY: 40,
    });

    expect(area.left).toBe(0);
    expect(isLeftToPage).toBeTruthy();
  });
});

async function pan(
  layer: HTMLElement,
  from: number,
  to: number
): Promise<boolean> {
  await fireEvent.touchStart(layer, {
    touches: [{ clientX: 10, clientY: from }],
  });
  return await fireEvent.touchMove(layer, {
    touches: [{ clientX: 10, clientY: to }],
  });
}

describe("panning the page with a finger while picking", () => {
  it("scrolls the scroll area under the finger", async () => {
    const { layer } = await startPicking();
    const area = makeScrollArea(screen.getByRole("list"), {
      x: "hidden",
      y: "auto",
    });
    pointAt(plan("Pro"));

    const isLeftToPage = await pan(layer, 100, 60);

    expect(area.top).toBe(40);
    expect(isLeftToPage).toBeFalsy();
  });

  it("leaves the pan to the page when the area under the finger cannot move that way", async () => {
    const { layer } = await startPicking();
    const area = makeScrollArea(screen.getByRole("list"), {
      x: "hidden",
      y: "auto",
    });
    pointAt(plan("Pro"));

    const isLeftToPage = await pan(layer, 60, 100);

    expect(area.top).toBe(0);
    expect(isLeftToPage).toBeTruthy();
  });

  it("keeps scrolling the area while the aim moves on to what comes under the finger", async () => {
    const { layer } = await startPicking();
    const area = makeScrollArea(screen.getByRole("list"), {
      x: "hidden",
      y: "auto",
    });
    await hover(layer, plan("Free"));
    await pan(layer, 100, 60);

    await hover(layer, plan("Team"));
    await fireEvent.touchMove(layer, {
      touches: [{ clientX: 10, clientY: 40 }],
    });

    expect(area.top).toBe(60);
  });
});

describe("reading sources for the aimed element", () => {
  it("asks the dev route nothing while the pointer sweeps, only once it rests", async () => {
    serveDevRoute();
    const { layer } = await startPicking();
    const route = vi.spyOn(globalThis, "fetch");
    vi.useFakeTimers();

    for (const name of ["Free", "Pro", "Team"]) {
      await hover(layer, plan(name));
      await act(() => {
        vi.advanceTimersByTime(40);
      });
    }
    expect(route).not.toHaveBeenCalled();

    await vi.waitFor(() => {
      expect(route).toHaveBeenCalledWith(
        expect.stringContaining(ENDPOINTS.source),
        expect.anything()
      );
    });
  });
});
