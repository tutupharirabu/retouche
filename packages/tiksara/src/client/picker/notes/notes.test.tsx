import { setTimeout as delay } from "node:timers/promises";

import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import Layer from "../../layer";
import {
  act,
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within,
} from "../../testing/dom";
import {
  clickOn,
  config,
  focusedIn,
  giveElementsSize,
  openButton,
  pointAt,
  serveDevRoute,
  startPicking,
  stubTopmost,
  Text,
  writtenAt,
} from "../../testing/layer-page";
import { isApplePlatform } from "../aim/keyboard";

const MOD = isApplePlatform() ? { metaKey: true } : { ctrlKey: true };
const THIS_FILE = "/repo/src/client/picker/notes/notes.test.tsx";
const writeText = vi.fn<(text: string) => Promise<void>>(async () => {});

beforeAll(() => {
  giveElementsSize();
});

beforeEach(() => {
  writeText.mockClear();
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText },
  });
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
  vi.unstubAllGlobals();
});

function Hero() {
  return <h1>Welcome</h1>;
}

function Landing() {
  return (
    <>
      <Hero />
      <Text class="text-lg" {...writtenAt(68, THIS_FILE)}>
        <em key="pricing" {...writtenAt(69, THIS_FILE)}>
          Pricing
        </em>
      </Text>
      <Layer config={config} />
    </>
  );
}

function noteField(panel: HTMLElement): HTMLTextAreaElement {
  const field = within(within(panel).getByRole("form")).getByRole("textbox");
  if (!(field instanceof HTMLTextAreaElement)) {
    throw new TypeError("The note field is not a textarea");
  }
  return field;
}

async function addNote(panel: HTMLElement, text: string): Promise<void> {
  const field = noteField(panel);
  await fireEvent.change(field, { target: { value: text } });
  await fireEvent.keyDown(field, { key: "Enter" });
}

function heading(): HTMLElement {
  return screen.getByRole("heading", { name: "Welcome" });
}

function copied(): string {
  return writeText.mock.calls.at(-1)?.[0] ?? "";
}

function marker(panel: HTMLElement, text: RegExp): HTMLElement {
  return within(panel).getByRole("button", { name: text });
}

describe("noting an element while picking", () => {
  it("opens a note on the clicked element and keeps picking once it is added", async () => {
    const { layer, panel } = await startPicking(() => <Landing />);

    await clickOn(layer, heading());

    const card = within(panel).getByRole("form", { name: /Hero/ });
    expect(focusedIn(panel)).toBe(noteField(panel));
    await addNote(panel, "Make it bolder");

    expect(within(panel).queryByRole("form")).toBeNull();
    expect(card.isConnected).toBeFalsy();
    expect(marker(panel, /1.*Make it bolder/)).toBeTruthy();
    expect(within(panel).getByRole("application")).toBe(layer);
    expect(focusedIn(panel)).toBe(layer);
  });

  it("copies the element and leaves pick mode on Enter with an empty note", async () => {
    const { layer, panel } = await startPicking(() => <Landing />);

    await clickOn(layer, heading());
    await fireEvent.keyDown(noteField(panel), { key: "Enter" });

    await waitFor(() => {
      expect(copied()).toContain("Hero");
    });
    expect(within(panel).queryByRole("application")).toBeNull();
  });

  it("aims with the keyboard and opens the note on the aimed element", async () => {
    const { layer, panel } = await startPicking(() => <Landing />);
    pointAt(screen.getByText("Pricing"));
    await fireEvent.pointerMove(layer, { clientX: 10, clientY: 10 });

    await fireEvent.keyDown(layer, { key: "ArrowUp" });
    await fireEvent.keyDown(layer, { key: "Enter" });

    expect(within(panel).getByRole("form", { name: /Text/ })).toBeTruthy();
  });

  it("keeps letters typed into a note out of the panel shortcuts", async () => {
    const { layer, panel } = await startPicking(() => <Landing />);
    await clickOn(layer, heading());
    const field = noteField(panel);

    await expect(fireEvent.keyDown(field, { key: "j" })).resolves.toBeTruthy();
    await expect(fireEvent.keyDown(field, { key: "k" })).resolves.toBeTruthy();
    await fireEvent.change(field, { target: { value: "jk" } });

    expect(noteField(panel).value).toBe("jk");
  });
});

describe("copying for a coding agent", () => {
  it("copies the aimed element with the copy shortcut", async () => {
    const { layer, panel } = await startPicking(() => <Landing />);
    pointAt(heading());
    await fireEvent.pointerMove(layer, { clientX: 10, clientY: 10 });

    await fireEvent.keyDown(layer, { code: "KeyC", key: "c", ...MOD });

    await waitFor(() => {
      expect(copied()).toContain("Hero");
    });
    expect(within(panel).queryByRole("form")).toBeNull();
    expect(within(panel).queryByRole("application")).toBeNull();
  });

  it("leaves a text selection in the note to the native copy", async () => {
    const { layer, panel } = await startPicking(() => <Landing />);
    await clickOn(layer, heading());
    const field = noteField(panel);
    await fireEvent.change(field, { target: { value: "Too tight" } });

    field.setSelectionRange(0, 3);
    await fireEvent.keyDown(field, { code: "KeyC", key: "c", ...MOD });
    expect(writeText).not.toHaveBeenCalled();

    field.setSelectionRange(9, 9);
    await fireEvent.keyDown(field, { code: "KeyC", key: "c", ...MOD });
    await waitFor(() => {
      expect(copied()).toContain("Too tight");
    });
    expect(copied()).toContain("Hero");
  });

  it("saves the open note and copies every note in order", async () => {
    const { layer, panel } = await startPicking(() => <Landing />);
    await clickOn(layer, heading());
    await addNote(panel, "First note");
    await clickOn(layer, screen.getByText("Pricing"));
    await fireEvent.change(noteField(panel), {
      target: { value: "Second note" },
    });

    await fireEvent.keyDown(noteField(panel), { key: "Enter", ...MOD });

    await waitFor(() => {
      expect(copied()).toContain("Second note");
    });
    const text = copied();
    expect(text.indexOf("First note")).toBeGreaterThan(-1);
    expect(text.indexOf("Second note")).toBeGreaterThan(
      text.indexOf("First note")
    );
    expect(within(panel).queryByRole("application")).toBeNull();
    expect(marker(panel, /2.*Second note/)).toBeTruthy();
  });
});

describe("where a copied element is written", () => {
  it("names the call site by the path the dev route reads", async () => {
    serveDevRoute();
    const { layer, panel } = await startPicking(() => <Landing />);
    await clickOn(layer, screen.getByText("Pricing"));
    await within(panel).findByTitle(/src\/pricing\.tsx/);

    await fireEvent.change(noteField(panel), { target: { value: "Calmer" } });
    await fireEvent.keyDown(noteField(panel), { key: "Enter", ...MOD });

    await waitFor(() => {
      expect(copied()).toContain("src/pricing.tsx");
    });
  });

  it("names the call site of an element copied the moment it is aimed", async () => {
    serveDevRoute();
    const { layer } = await startPicking(() => <Landing />);
    pointAt(screen.getByText("Pricing"));
    await fireEvent.pointerMove(layer, { clientX: 10, clientY: 10 });

    await fireEvent.keyDown(layer, { code: "KeyC", key: "c", ...MOD });

    await waitFor(() => {
      expect(copied()).toContain("src/pricing.tsx");
    });
  });
});

async function trayWithNote() {
  const { layer, panel } = await startPicking(() => <Landing />);
  await clickOn(layer, heading());
  await addNote(panel, "Make it bolder");
  await fireEvent.keyDown(layer, { key: "Escape" });
  return {
    panel,
    tray: within(panel).getByRole("region", { name: /notes/i }),
  };
}

describe("clearing the notes", () => {
  it("copies, clears and brings back the notes from the tray", async () => {
    const { panel, tray } = await trayWithNote();

    await fireEvent.click(within(tray).getByRole("button", { name: /copy/i }));
    await waitFor(() => {
      expect(copied()).toContain("Make it bolder");
    });

    await fireEvent.click(within(tray).getByRole("button", { name: /clear/i }));
    expect(within(panel).queryByRole("button", { name: /bolder/ })).toBeNull();
    expect(tray.textContent).toContain("Note deleted");

    await fireEvent.click(within(tray).getByRole("button", { name: "Undo" }));
    expect(
      within(panel).getByRole("button", { name: /bolder/ })
    ).toBeInstanceOf(HTMLButtonElement);
  });

  it("lets the undo go after a while", async () => {
    const { panel, tray } = await trayWithNote();

    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      await fireEvent.click(
        within(tray).getByRole("button", { name: /clear/i })
      );
      await act(async () => {
        await vi.advanceTimersByTimeAsync(6000);
      });
      expect(
        within(panel).queryByRole("region", { name: /notes/i })
      ).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("the notes tray", () => {
  it("hands the keys back to the page after a tray action", async () => {
    const { layer, panel } = await startPicking(() => <Landing />);
    await clickOn(layer, heading());
    await addNote(panel, "Make it bolder");
    const tray = within(panel).getByRole("region", { name: /notes/i });
    const copyAll = within(tray).getByRole("button", { name: /copy/i });

    copyAll.focus();
    await fireEvent.click(copyAll);
    const focused = focusedIn(panel);
    if (!focused) {
      throw new TypeError("Nothing in the overlay has focus");
    }
    await fireEvent.keyDown(focused, { code: "KeyC", key: "c", ...MOD });

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledTimes(2);
    });
    const texts = writeText.mock.calls.map(([text]) => text);
    expect(
      texts.filter((text) => !text.includes("Make it bolder"))
    ).toStrictEqual([expect.stringContaining("Hero")]);
  });
});

describe("leaving and revisiting notes", () => {
  it("discards the open note on Escape, then leaves pick mode", async () => {
    const { layer, panel } = await startPicking(() => <Landing />);
    await clickOn(layer, heading());
    await fireEvent.change(noteField(panel), {
      target: { value: "Never mind" },
    });

    await fireEvent.keyDown(noteField(panel), { key: "Escape" });

    expect(within(panel).queryByRole("form")).toBeNull();
    expect(
      within(panel).queryByRole("button", { name: /Never mind/ })
    ).toBeNull();
    expect(focusedIn(panel)).toBe(layer);

    await fireEvent.keyDown(layer, { key: "Escape" });

    expect(within(panel).queryByRole("application")).toBeNull();
    expect(openButton(panel).getAttribute("aria-expanded")).toBe("false");
  });

  it("edits a note from its marker and removes it once emptied", async () => {
    const { layer, panel } = await startPicking(() => <Landing />);
    await clickOn(layer, heading());
    await addNote(panel, "First take");
    await fireEvent.keyDown(layer, { key: "Escape" });

    await fireEvent.click(marker(panel, /First take/));
    expect(noteField(panel).value).toBe("First take");
    await addNote(panel, "Second take");
    expect(marker(panel, /1.*Second take/)).toBeTruthy();

    await fireEvent.click(marker(panel, /Second take/));
    await addNote(panel, "");

    expect(within(panel).queryByRole("button", { name: /take/ })).toBeNull();
  });
});

describe("a marker whose element sits in a scroll area", () => {
  it("hides a marker while its element is scrolled out of the area that clips it", async () => {
    const { layer, panel } = await startPicking(() => <Landing />);
    await clickOn(layer, heading());
    await addNote(panel, "Make it bolder");

    heading().parentElement?.style.setProperty("overflow-y", "hidden");
    Object.defineProperty(heading(), "getBoundingClientRect", {
      value: () => new DOMRect(0, 100, 200, 20),
    });
    await fireEvent.scroll(window);

    await waitFor(() => {
      expect(
        within(panel).queryByRole("button", { name: /bolder/ })
      ).toBeNull();
    });
  });

  it("keeps a marker whose element scrolls out of the area that clips it and back, instead of fading it out and in again", async () => {
    const { layer, panel } = await startPicking(() => <Landing />);
    await clickOn(layer, heading());
    await addNote(panel, "Make it bolder");
    const pinned = await within(panel).findByRole("button", { name: /bolder/ });
    let top = 100;
    heading().parentElement?.style.setProperty("overflow-y", "hidden");
    Object.defineProperty(heading(), "getBoundingClientRect", {
      value: () => new DOMRect(0, top, 200, 20),
    });
    await fireEvent.scroll(window);
    await waitFor(() => {
      expect(
        within(panel).queryByRole("button", { name: /bolder/ })
      ).toBeNull();
    });
    top = 0;
    await fireEvent.scroll(window);

    await expect(
      within(panel).findByRole("button", { name: /bolder/ })
    ).resolves.toBe(pinned);
  });
});

describe("a marker whose element sits behind a modal", () => {
  it("hides while the modal covers its element", async () => {
    const { layer, panel } = await startPicking(() => <Landing />);
    await clickOn(layer, heading());
    await addNote(panel, "Make it bolder");
    await within(panel).findByRole("button", { name: /bolder/ });

    const backdrop = document.createElement("div");
    stubTopmost(() => backdrop);
    await fireEvent.scroll(window);

    await waitFor(() => {
      expect(
        within(panel).queryByRole("button", { name: /bolder/ })
      ).toBeNull();
    });
  });
});

describe("a marker while its scroll area scrolls", () => {
  it("steps aside while the area holding its element scrolls, and comes back once it stops", async () => {
    const { layer, panel } = await startPicking(() => <Landing />);
    await clickOn(layer, heading());
    await addNote(panel, "Make it bolder");
    const pinned = await within(panel).findByRole("button", { name: /bolder/ });

    await fireEvent.scroll(heading().parentElement ?? window);

    expect(within(panel).queryByRole("button", { name: /bolder/ })).toBeNull();
    await expect(
      within(panel).findByRole("button", { name: /bolder/ })
    ).resolves.toBe(pinned);
  });
});

describe("a marker under the pointer", () => {
  it("holds still while its element shifts as the pointer leaves the element for the marker, and follows it once the pointer moves on", async () => {
    const { layer, panel } = await startPicking(() => <Landing />);
    await clickOn(layer, heading());
    await addNote(panel, "Make it bolder");
    const pin = await within(panel).findByRole("button", { name: /bolder/ });
    const underPointer = pin.parentElement?.style.translate;

    await fireEvent.pointerOver(pin);
    Object.defineProperty(heading(), "getBoundingClientRect", {
      value: () => new DOMRect(0, 60, 200, 20),
    });
    await fireEvent.scroll(window);
    await delay(100);
    expect(pin.parentElement?.style.translate).toBe(underPointer);

    await fireEvent.pointerOut(pin);
    expect(pin.parentElement?.style.translate).not.toBe(underPointer);
  });
});
