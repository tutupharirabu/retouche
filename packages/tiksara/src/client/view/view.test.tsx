import { describe, expect, it, vi } from "vitest";
import { type Ref, shallowRef, type VNodeChild } from "vue";

import { fireEvent, render, screen } from "../testing/dom";
import { afterRender } from "./after-render";
import { attached } from "./attached";
import { useStore } from "./use-store";
import { view } from "./view";

interface RowProps {
  foot?: () => VNodeChild;
  isMarked: boolean;
  label: string;
  onPick: (label: string) => void;
}

const Row = view<RowProps>(
  "Row",
  { foot: null, isMarked: null, label: null, onPick: null },
  (props, { slots }) =>
    () => (
      <li class="row" data-marked={props.isMarked} style={{ width: "4px" }}>
        {props.isMarked && <b>marked</b>}
        <button
          onClick={() => {
            props.onPick(props.label);
          }}
          type="button"
        >
          {props.label}
        </button>
        {slots.default?.()}
        {props.foot?.()}
      </li>
    )
);

describe("a view", () => {
  it("draws its props and children, and draws again when a ref it was given changes", async () => {
    const onPick = vi.fn<(label: string) => void>();
    const isMarked = shallowRef(false);
    render(() => (
      <ul>
        <Row
          foot={() => <i>foot</i>}
          isMarked={isMarked.value}
          label="One"
          onPick={onPick}
        >
          <span>child</span>
        </Row>
      </ul>
    ));
    const row = screen.getByRole("listitem");
    expect(row.textContent).toBe("Onechildfoot");
    await fireEvent.click(screen.getByRole("button"));
    expect(onPick.mock.calls).toStrictEqual([["One"]]);
    isMarked.value = true;
    await vi.waitFor(() => {
      expect(row.textContent).toBe("markedOnechildfoot");
    });
    expect(row.dataset.marked).toBe("true");
  });
});

interface TrackedProps {
  seen: string[];
  value: number;
}

const Tracked = view<TrackedProps>(
  "Tracked",
  { seen: null, value: null },
  (props) => {
    const box: Ref<HTMLElement | null> = shallowRef(null);
    afterRender(
      () => [props.value > 1],
      ([isLarge]) => {
        props.seen.push(`on ${isLarge} ${box.value?.textContent}`);
        return () => {
          props.seen.push(`off ${isLarge}`);
        };
      }
    );
    return () => <p ref={box}>{props.value}</p>;
  }
);

describe(afterRender, () => {
  it("runs on the drawn page, only when a dep changed, and cleans up", async () => {
    const seen: string[] = [];
    const { rerender, unmount } = render(() => (
      <Tracked seen={seen} value={0} />
    ));
    await rerender(() => <Tracked seen={seen} value={1} />);
    expect(seen).toStrictEqual(["on false 0"]);
    await rerender(() => <Tracked seen={seen} value={2} />);
    unmount();
    expect(seen).toStrictEqual([
      "on false 0",
      "off false",
      "on true 2",
      "off true",
    ]);
  });
});

describe(attached, () => {
  it("lets go of each element while it is still on the page, whatever drew in between", async () => {
    const seen: string[] = [];
    const watch = (element: HTMLElement) => {
      seen.push(`in ${element.textContent}`);
      return () => {
        seen.push(`out ${element.textContent} ${element.isConnected}`);
      };
    };
    const rows = (...labels: string[]) => (
      <ul>
        {labels.map((label) => (
          <li key={label} {...attached(watch)}>
            {label}
          </li>
        ))}
      </ul>
    );
    const { rerender } = render(() => rows("a", "b"));
    await rerender(() => rows("a", "b"));
    await rerender(() => rows("b"));
    await rerender(() => null);
    expect(seen).toStrictEqual(["in a", "in b", "out a true", "out b true"]);
  });
});

describe(useStore, () => {
  it("follows the store until the component leaves", async () => {
    const listeners = new Set<() => void>();
    let count = 1;
    const Count = view("Count", {}, () => {
      const shown = useStore(
        (onChange) => {
          listeners.add(onChange);
          return () => {
            listeners.delete(onChange);
          };
        },
        () => count
      );
      return () => <p>{shown.value}</p>;
    });
    const { container, unmount } = render(() => <Count />);
    count = 2;
    for (const listener of listeners) {
      listener();
    }
    await vi.waitFor(() => {
      expect(container.textContent).toBe("2");
    });
    unmount();
    expect(listeners.size).toBe(0);
  });
});
