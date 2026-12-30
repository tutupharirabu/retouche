import { setTimeout as delay } from "node:timers/promises";

import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { shallowRef, type VNode } from "vue";

import Layer from "../../layer";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "../../testing/dom";
import { config, openButton, overlay } from "../../testing/layer-page";
import { view } from "../../view/view";

const SETTLED_MS = 500;

let pageRender = vi.fn<() => void>();

function notePageRender(): void {
  pageRender();
}

const Text = view("Text", {}, (_props, { slots }) => () => (
  <span class="text-sm font-normal">{slots.default?.()}</span>
));

const Storefront = view("Storefront", {}, () => {
  const headline = shallowRef("text-lg");
  return () => {
    notePageRender();
    return (
      <>
        <button
          onClick={() => {
            headline.value = "text-xl";
          }}
          type="button"
        >
          Enlarge
        </button>
        <Text class={headline.value}>Pricing</Text>
        <Text class="font-bold">Plans</Text>
      </>
    );
  };
});

function Catalog() {
  notePageRender();
  return (
    <>
      <Text class="text-lg">Pricing</Text>
      <Text class="text-xl">Plans</Text>
      <Text class="text-xs">Billing</Text>
      <Text class="font-bold">Support</Text>
      <Text class="font-light">Careers</Text>
      <Text class="font-semibold">Status</Text>
    </>
  );
}

function NestedHeadline() {
  notePageRender();
  return (
    <Text class="text-lg">
      Pricing <Text class="font-bold">Plans</Text>
    </Text>
  );
}

function PlanNames() {
  notePageRender();
  return (
    <>
      {["Starter", "Team", "Scale"].map((plan) => (
        <Text class="text-lg" key={plan}>
          {plan}
        </Text>
      ))}
    </>
  );
}

function renderPage(page: VNode) {
  pageRender = vi.fn<() => void>();
  render(() => (
    <>
      {page}
      <Layer config={config} />
    </>
  ));
  return pageRender;
}

async function overlayCounting(sites: number): Promise<HTMLElement> {
  const panel = await waitFor(overlay);
  await waitFor(() => {
    expect(openButton(panel).textContent).toContain(String(sites));
  });
  return panel;
}

beforeAll(() => {
  Element.prototype.scrollIntoView = () => {};
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
});

describe("the panel while it is closed", () => {
  it("leaves the page alone after it loads", async () => {
    const onPageRender = renderPage(<Storefront />);
    await overlayCounting(2);

    await delay(SETTLED_MS);

    expect(onPageRender).toHaveBeenCalledOnce();
  });

  it("leaves the page alone when the app changes an override", async () => {
    const onPageRender = renderPage(<Storefront />);
    await overlayCounting(2);

    await fireEvent.click(screen.getByRole("button", { name: "Enlarge" }));
    await delay(SETTLED_MS);

    expect(onPageRender).toHaveBeenCalledTimes(2);
  });

  it("leaves the page alone when the app changes the inspected override", async () => {
    const onPageRender = renderPage(<Storefront />);
    const panel = await overlayCounting(2);
    await fireEvent.click(openButton(panel));
    await fireEvent.click(
      await within(panel).findByRole("button", { name: /Pricing/ })
    );
    await within(panel).findByRole("list", { name: /propert/i });
    await delay(SETTLED_MS);
    await fireEvent.click(
      within(panel).getByRole("button", { name: /close/i })
    );
    const rendersWhenClosed = onPageRender.mock.calls.length;

    await fireEvent.click(screen.getByRole("button", { name: "Enlarge" }));
    await delay(SETTLED_MS);

    expect(onPageRender).toHaveBeenCalledTimes(rendersWhenClosed + 1);
  });
});

describe("opening the overrides list", () => {
  it("measures every row in one pass over the page", async () => {
    const onPageRender = renderPage(<Catalog />);
    const panel = await overlayCounting(6);

    await fireEvent.click(openButton(panel));
    const replaced = await Promise.all(
      [
        ["Pricing", "text-sm"],
        ["Plans", "text-sm"],
        ["Billing", "text-sm"],
        ["Support", "font-normal"],
        ["Careers", "font-normal"],
        ["Status", "font-normal"],
      ].map(async ([label = "", component = ""]) => {
        const row = await within(panel).findByRole("button", {
          name: new RegExp(label),
        });
        return await within(row).findByText(component);
      })
    );
    await delay(SETTLED_MS);

    expect(replaced).toHaveLength(6);
    expect(onPageRender).toHaveBeenCalledOnce();
  });

  it("shows what each nested override replaces", async () => {
    renderPage(<NestedHeadline />);
    const panel = await overlayCounting(2);

    await fireEvent.click(openButton(panel));
    const outer = await within(panel).findByRole("button", {
      name: /Pricing/,
    });
    const inner = within(panel)
      .getAllByRole("button", { name: /Plans/ })
      .find((row) => row !== outer);
    if (!inner) {
      throw new Error("Expected a row for the nested override");
    }

    await expect(within(outer).findByText("text-sm")).resolves.toBeTruthy();
    await expect(within(inner).findByText("font-normal")).resolves.toBeTruthy();
  });

  it("names how many elements a call site renders to a screen reader", async () => {
    renderPage(<PlanNames />);
    const panel = await overlayCounting(1);

    await fireEvent.click(openButton(panel));

    await expect(
      within(panel).findByRole("button", { name: /Starter.*3 elements/ })
    ).resolves.toBeTruthy();
  });
});

describe("returning to the overrides list", () => {
  it("remembers what each row replaces after inspecting one", async () => {
    const onPageRender = renderPage(<Catalog />);
    const panel = await overlayCounting(6);
    await fireEvent.click(openButton(panel));
    const pricing = await within(panel).findByRole("button", {
      name: /Pricing/,
    });
    await within(pricing).findByText("text-sm");
    await fireEvent.click(pricing);
    await within(panel).findByRole("list", { name: /propert/i });
    await delay(SETTLED_MS);
    const rendersWhileInspecting = onPageRender.mock.calls.length;

    await fireEvent.click(within(panel).getByRole("button", { name: /back/i }));
    const row = await within(panel).findByRole("button", { name: /Status/ });
    await within(row).findByText("font-normal");
    await delay(SETTLED_MS);

    expect(onPageRender).toHaveBeenCalledTimes(rendersWhileInspecting);
  });
});

describe("a page without overrides", () => {
  it("counts the watched components instead of naming each one", async () => {
    const watched = ["Badge", "Button", "Card", "Dialog", "Text"];
    render(() => (
      <>
        <Text>Pricing</Text>
        <Layer config={{ components: watched }} />
      </>
    ));
    const panel = await waitFor(overlay);
    await fireEvent.click(openButton(panel));

    await within(panel).findByText(/5 components/);

    expect(within(panel).queryByText(/Badge|Dialog/)).toBeNull();
  });
});
