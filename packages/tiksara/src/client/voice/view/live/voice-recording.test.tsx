import { describe, expect, it } from "vitest";

import { fireEvent, render, screen } from "../../../testing/dom";
import { fakeVoice } from "../../testing/voice-fixture";
import { VoiceRecording } from "./voice-recording";

function recordingView() {
  return screen.getByRole("region", { name: "Recording" });
}

describe("the panel's recording view", () => {
  it("says the outline is hidden while Space is held", async () => {
    render(() => (
      <VoiceRecording voice={fakeVoice({ phase: "recording" }).voice} />
    ));
    const before = recordingView().textContent;

    await fireEvent.keyDown(window, { key: " " });
    const held = recordingView().textContent;
    await fireEvent.keyUp(window, { key: " " });

    expect(held).not.toBe(before);
    expect(recordingView().textContent).toBe(before);
  });
});
