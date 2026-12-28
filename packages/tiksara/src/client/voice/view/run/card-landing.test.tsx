import { describe, expect, it } from "vitest";

import { act, render, screen } from "../../../testing/dom";
import {
  fakeVoice,
  voiceFeedback,
  voicePassage,
  voiceSession,
} from "../../testing/voice-fixture";
import { VoiceView } from "../spots/voice-view";

const CLAUDE = { id: "claude", name: "Claude Code" };
const SAID = voicePassage("p1", { text: "The header is far too heavy" });
const LIGHTEN = voiceFeedback("f1", {
  passageIds: ["p1"],
  title: "Lighten the header",
});

function cardOf(title: string): HTMLElement | null {
  return screen.getByRole("heading", { name: title }).closest("article");
}

describe("cards the agent writes while the run is on screen", () => {
  it("land from the title the run drafted for them", async () => {
    const fake = fakeVoice({
      analysis: { agent: CLAUDE, kind: "running" },
      session: voiceSession({ passages: [SAID] }),
    });
    fake.running({
      agent: CLAUDE,
      answer: '{"items":[{"id":"x","title":"Lighten the header","detail":"',
      model: null,
      startedAt: Date.now(),
      thinking: "",
      thinkingFrom: 0,
      tools: [],
    });
    const { rerender } = render(() => (
      <VoiceView editor={null} voice={fake.voice} />
    ));

    await act(() => {
      fake.running(null);
    });
    await rerender(() => (
      <VoiceView
        editor={null}
        voice={{
          ...fake.voice,
          analysis: { kind: "idle" },
          session: voiceSession({ feedback: [LIGHTEN], passages: [SAID] }),
        }}
      />
    ));

    expect(cardOf(LIGHTEN.title)?.dataset.landing).toBe("");
  });

  it("simply sit there when the session is opened later", () => {
    const fake = fakeVoice({
      session: voiceSession({ feedback: [LIGHTEN], passages: [SAID] }),
    });
    render(() => <VoiceView editor={null} voice={fake.voice} />);

    expect(cardOf(LIGHTEN.title)?.dataset.landing).toBeUndefined();
  });
});
