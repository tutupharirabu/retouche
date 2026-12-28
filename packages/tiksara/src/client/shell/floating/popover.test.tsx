import { setTimeout as delay } from "node:timers/promises";

import { expect, it } from "vitest";
import { shallowRef } from "vue";

import { act, render, screen } from "../../testing/dom";
import { Popover } from "./popover";

it("keeps the place it was given when what it shows is drawn again", async () => {
  const count = shallowRef(1);
  render(() => (
    <Popover
      anchor={() => document.body}
      host={document.body}
      isOpen
      label="Settings"
      onClose={() => {}}
      placing={{ side: "bottom" }}
      popupClass={`draw-${count.value}`}
      popupId="settings"
      trigger={() => null}
    >
      {count.value}
    </Popover>
  ));
  const popup = await screen.findByRole("dialog", { name: "Settings" });
  const { parentElement: positioner } = popup;
  await delay(20);
  positioner?.style.setProperty("left", "40px");

  await act(() => {
    count.value = 2;
  });

  expect(popup.className).toBe("draw-2");
  expect(positioner?.style.left).toBe("40px");
});
