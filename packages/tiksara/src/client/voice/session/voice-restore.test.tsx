import { describe, expect, it } from "vitest";

import { cleanup } from "../../testing/dom";
import { listening } from "./testing/voice-browser";
import {
  press,
  setUpVoicePage,
  showVoicePage,
  startRecording,
  voice,
  wait,
} from "./testing/voice-page";

const route = setUpVoicePage();

async function reviewThenLoseIt(): Promise<void> {
  await startRecording();
  listening().conclude("the avatar is stretched");
  await wait(1500);
  await press(() => {
    voice().actions.stop();
  });
  await wait(100);
  route.server().goDown();
  cleanup();
  showVoicePage();
  await wait(100);
  route.server().comeBack();
}

describe("a new recording over a review the page could not bring back", () => {
  it("is the session a reload brings back once something is said", async () => {
    await reviewThenLoseIt();
    await press(() => {
      voice().actions.start();
    });
    listening().conclude("the price is too small");
    await wait(1500);
    cleanup();
    showVoicePage();
    await wait(100);

    expect(voice().session?.id).toBe("session-2");
    expect(voice().session?.passages).toHaveLength(1);
  });
});
