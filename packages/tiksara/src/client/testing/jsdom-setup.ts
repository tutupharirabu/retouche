import { configure } from "@testing-library/dom";
import { afterAll, afterEach, beforeAll, beforeEach } from "vitest";

import { listenOnThePage, network } from "./network";
import { stubSystemTheme } from "./system-theme";

// Vue only warns when a component gets a prop or a child it cannot use: here that fails the test.
const printWarning = console.warn;

function failOnVueWarning(...parts: unknown[]): void {
  if (String(parts[0]).startsWith("[Vue warn]")) {
    throw new Error(parts.map(String).join(" "));
  }
  printWarning(...parts);
}

function showModal(this: HTMLDialogElement): void {
  this.open = true;
}

function closeDialog(this: HTMLDialogElement): void {
  if (this.open) {
    this.open = false;
    this.dispatchEvent(new Event("close"));
  }
}

if (
  "HTMLDialogElement" in globalThis &&
  !("showModal" in HTMLDialogElement.prototype)
) {
  Object.assign(HTMLDialogElement.prototype, { close: closeDialog, showModal });
}

// jsdom has no `inert`, and Vue sets a property it cannot find as an attribute, whatever its value.
if ("HTMLElement" in globalThis && !("inert" in HTMLElement.prototype)) {
  Object.defineProperty(HTMLElement.prototype, "inert", {
    configurable: true,
    get(this: HTMLElement) {
      return this.hasAttribute("inert");
    },
    set(this: HTMLElement, isInert: boolean) {
      this.toggleAttribute("inert", isInert);
    },
  });
}

// jsdom paints nothing, so nothing covers anything until a test says so.
if ("Document" in globalThis && !("elementsFromPoint" in Document.prototype)) {
  Object.assign(Document.prototype, { elementsFromPoint: () => [] });
}

if ("Element" in globalThis && !("scrollIntoView" in Element.prototype)) {
  Object.assign(Element.prototype, { scrollIntoView: () => {} });
}

// A slow machine still finds what a fast one does; a passing test never waits this long.
configure({ asyncUtilTimeout: 5000 });

beforeAll(() => {
  listenOnThePage();
});

afterEach(() => {
  network.resetHandlers();
});

afterAll(() => {
  network.close();
});

beforeEach(() => {
  stubSystemTheme("light");
  console.warn = failOnVueWarning;
});
