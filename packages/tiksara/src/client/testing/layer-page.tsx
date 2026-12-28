import { http } from "msw";
import { type Mock, onTestFinished, vi } from "vitest";
import type { VNodeChild } from "vue";

import {
  ENDPOINTS,
  TIKSARA_VERSION,
  ROUTE_BASE,
  STATUS_MARKER,
} from "../../protocol";
import { writeVueSite } from "../../source/vue-site";
import Layer from "../layer";
import { view } from "../view/view";
import {
  fireEvent,
  getDefaultNormalizer,
  type MatcherFunction,
  render,
  waitFor,
  within,
} from "./dom";
import { network } from "./network";

const LENSES_NAME = /filter/i;
export const OPEN_NAME = /open/i;
const PICK_NAME = /pick/i;
const OVERRIDE_LINE = 12;
const SOURCE_LINES = 30;
const CONFIG_FILE = "tiksara.config.ts";
const TEXT_FILE = "layer-page";
const MAPPED_LINES = 400;

export const config = { components: ["Text"] };

/** Marks a tag as written at `line` of `fileName`, as the build marks every tag of a template. */
export function writtenAt(line: number, fileName = "/repo/src/layer-page.tsx") {
  const site = writeVueSite({ column: 1, fileName, line });
  return {
    onVnodeBeforeUnmount: Object.assign(() => {}, { toString: () => site }),
  };
}

export const Text = view("Text", {}, (_props, { slots }) => () => (
  <p class="text-sm" {...writtenAt(3)}>
    {slots.default?.()}
  </p>
));

interface PageProps {
  hasVoice?: boolean;
  headline?: string;
  rememberDotVisibility?: boolean;
  version?: number;
}

export const Page = view<PageProps>(
  "Page",
  {
    hasVoice: null,
    headline: null,
    rememberDotVisibility: null,
    version: null,
  },
  (props) => () => (
    <>
      <Text class={props.headline} key={props.version ?? 0} {...writtenAt(12)}>
        Pricing
      </Text>
      <Text class="font-bold" {...writtenAt(16)}>
        Plans
      </Text>
      <Layer
        config={config}
        rememberDotVisibility={props.rememberDotVisibility ?? true}
        voice={props.hasVoice ?? false}
      />
    </>
  )
);

export function overlay(): HTMLElement {
  const root = document
    .querySelector("[data-tiksara]")
    ?.shadowRoot?.querySelector(".dt");
  if (!(root instanceof HTMLElement)) {
    throw new TypeError("The overlay is not mounted");
  }
  return root;
}

export function focusedIn(panel: HTMLElement): Element | null {
  const root = panel.getRootNode();
  return root instanceof ShadowRoot ? root.activeElement : null;
}

export function lens(panel: HTMLElement, name: RegExp): HTMLElement {
  return within(
    within(panel).getByRole("list", { name: LENSES_NAME })
  ).getByRole("button", { name });
}

export function openButton(panel: HTMLElement): HTMLElement {
  return within(panel).getByRole("button", { name: OPEN_NAME });
}

export function pickButton(panel: HTMLElement): HTMLElement {
  const visible = within(panel)
    .getAllByRole("button", { name: PICK_NAME })
    .find((button) => !button.closest("[inert]"));
  if (!visible) {
    throw new TypeError("No pick button is reachable");
  }
  return visible;
}

export function pointAt(element: Element): void {
  const host = document.querySelector("[data-tiksara]");
  Object.defineProperty(document, "elementsFromPoint", {
    configurable: true,
    value: () => [host, element, document.body, document.documentElement],
  });
}

export async function startPicking(page: () => VNodeChild): Promise<{
  layer: HTMLElement;
  panel: HTMLElement;
}> {
  render(page);
  const panel = await waitFor(overlay);
  await fireEvent.click(pickButton(panel));
  const layer = within(panel).getByRole("application", { name: PICK_NAME });
  return { layer, panel };
}

export async function clickOn(
  layer: HTMLElement,
  element: Element
): Promise<void> {
  pointAt(element);
  await fireEvent.pointerMove(layer, { clientX: 10, clientY: 10 });
  await fireEvent.click(layer, { clientX: 10, clientY: 10 });
}

export function codeStep(panel: HTMLElement, name: RegExp): HTMLElement {
  const code = within(panel).getByRole("region", { name: /code/i });
  const step = within(code).getByRole("heading", { name }).closest("li");
  if (!step) {
    throw new Error(`No code step for ${name}`);
  }
  return step;
}

export function byWholeText(text: string | RegExp): MatcherFunction {
  const normalize = getDefaultNormalizer();
  const shows = (element: Element): boolean => {
    const shown = normalize(element.textContent);
    return text instanceof RegExp ? text.test(shown) : shown === text;
  };
  return (_content, element) =>
    element !== null && shows(element) && ![...element.children].some(shows);
}

export function captureClipboard(): Mock<Clipboard["writeText"]> {
  const writeText = vi.fn<Clipboard["writeText"]>().mockResolvedValue();
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText },
  });
  return writeText;
}

// jsdom lays nothing out: every box is 0x0 and Range has no geometry at all.
function sizedBox(): DOMRect {
  return new DOMRect(0, 0, 200, 20);
}

export function giveElementsSize(): void {
  Element.prototype.getBoundingClientRect = sizedBox;
  Range.prototype.getBoundingClientRect = sizedBox;
  Element.prototype.scrollIntoView = () => {};
}

function sourceFile(options: { elementLength: number; length: number }) {
  const { elementLength, length } = options;
  const elementEnd = OVERRIDE_LINE + elementLength - 1;
  const lines = Array.from({ length }, () => "const filler = 1;");
  lines[0] = "const firstLine = 1;";
  lines[elementEnd - 1] = "</Section>";
  lines[OVERRIDE_LINE - 1] = '<Text className="text-lg">Pricing</Text>';
  lines[length - 1] = "const lastLine = 1;";
  return {
    absolutePath: "/repo/src/pricing.tsx",
    code: lines.join("\n"),
    column: 0,
    elementLines: { end: elementEnd, start: OVERRIDE_LINE },
    line: OVERRIDE_LINE,
    path: "src/pricing.tsx",
  };
}

interface DevRouteFiles {
  config?: string;
  elementLength?: number;
  length?: number;
  refusedFile?: string;
  textPath?: string;
  update?: string;
}

function answerDevRoute(url: string, files: DevRouteFiles): Response {
  const { config: code, elementLength = 1, length = SOURCE_LINES } = files;
  const { refusedFile, textPath } = files;
  const file = sourceFile({ elementLength, length });
  if (refusedFile !== undefined && url.includes(refusedFile)) {
    return Response.json(
      { error: "Tiksara does not read files inside node_modules." },
      { status: 403 }
    );
  }
  if (url.includes(CONFIG_FILE)) {
    return code === undefined
      ? Response.json({ error: "Not found." }, { status: 404 })
      : Response.json({
          ...file,
          absolutePath: `/repo/${CONFIG_FILE}`,
          code,
          elementLines: null,
          line: null,
          path: CONFIG_FILE,
        });
  }
  if (url.includes(ENDPOINTS.release)) {
    return Response.json({ update: files.update ?? null });
  }
  if (textPath !== undefined && url.includes(TEXT_FILE)) {
    return Response.json({
      ...file,
      absolutePath: `/repo/${textPath}`,
      path: textPath,
    });
  }
  const body = url.includes(ENDPOINTS.status)
    ? { editor: "vscode", marker: STATUS_MARKER, version: TIKSARA_VERSION }
    : file;
  return Response.json(body);
}

export function serveDevRoute(files: DevRouteFiles = {}): void {
  network.use(
    http.all(`${ROUTE_BASE}/*`, ({ request }) =>
      answerDevRoute(request.url, files)
    )
  );
}

function inlineSourceMap(mapped: { line: string; path: string }): string {
  const lines = Array.from({ length: MAPPED_LINES }, () => mapped.line);
  const map = {
    mappings: ["AAAA", ...lines.map(() => "AACA")].join(";"),
    sources: [mapped.path],
    sourcesContent: [lines.join("\n")],
    version: 3,
  };
  return `//# sourceMappingURL=data:application/json;base64,${btoa(JSON.stringify(map))}`;
}

export function serveWithoutDevRoute(
  mapped: { line: string; path: string } | null
): void {
  const map = mapped === null ? "" : `\n${inlineSourceMap(mapped)}`;
  network.use(
    http.all(
      `${ROUTE_BASE}/*`,
      () =>
        new Response("<!doctype html><title>App</title>", {
          headers: { "content-type": "text/html" },
          status: 404,
        })
    ),
    http.get(
      "*",
      () =>
        new Response(`export {};${map}`, {
          headers: { "content-type": "text/javascript" },
        })
    )
  );
}

interface ViewportEntry {
  boundingClientRect: DOMRectReadOnly;
  isIntersecting: boolean;
  target: Element;
}

export function stubViewport(isInReach: (element: Element) => boolean) {
  const reports = new Set<() => void>();
  class ViewportObserver {
    readonly #targets = new Set<Element>();
    readonly #report: () => void;

    constructor(onChange: (entries: ViewportEntry[]) => void) {
      this.#report = () => {
        if (this.#targets.size > 0) {
          onChange(
            [...this.#targets].map((target) => ({
              boundingClientRect: target.getBoundingClientRect(),
              isIntersecting: isInReach(target),
              target,
            }))
          );
        }
      };
      reports.add(this.#report);
    }

    observe(target: Element): void {
      this.#targets.add(target);
      queueMicrotask(this.#report);
    }

    unobserve(target: Element): void {
      this.#targets.delete(target);
    }

    disconnect(): void {
      this.#targets.clear();
      reports.delete(this.#report);
    }
  }
  vi.stubGlobal("IntersectionObserver", ViewportObserver);
  return {
    scroll: () => {
      for (const report of reports) {
        report();
      }
    },
  };
}

export function stubTopmost(topAt: (x: number, y: number) => Element | null) {
  Object.defineProperty(document, "elementsFromPoint", {
    configurable: true,
    value: (x: number, y: number) => {
      const top = topAt(x, y);
      return top ? [top] : [];
    },
  });
  onTestFinished(() => {
    Reflect.deleteProperty(document, "elementsFromPoint");
  });
}

export function holdExits(): () => void {
  const { promise: finished, resolve } = Promise.withResolvers<null>();
  Object.defineProperty(HTMLElement.prototype, "getAnimations", {
    configurable: true,
    value: () => [{ finished }],
  });
  return () => {
    resolve(null);
  };
}
