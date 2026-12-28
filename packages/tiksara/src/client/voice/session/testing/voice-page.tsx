import { afterEach, beforeEach, expect, vi } from "vitest";
import { type ComputedRef, shallowRef } from "vue";

import {
  type CatalogAgent,
  type ListedAgent,
  type ListedTranscriber,
  TIKSARA_VERSION,
  STATUS_MARKER,
} from "../../../../protocol";
import { probeDevRoute } from "../../../route/dev-route";
import type { DevRouteState } from "../../../route/use-dev-route";
import { act, cleanup, fireEvent, render, screen } from "../../../testing/dom";
import { afterRender } from "../../../view/after-render";
import { view } from "../../../view/view";
import { useVoice } from "../../use-voice";
import type { Voice } from "../../voice";
import { serveVoiceRoute, type VoiceServer } from "./server/voice-server";
import { fakeVoiceBrowser, listening } from "./voice-browser";

let shown: ComputedRef<Voice> | null = null;
const isSessionShown = shallowRef(true);

const VoiceProbe = view<{ first: DevRouteState }>(
  "VoiceProbe",
  { first: null },
  (props) => {
    const route = shallowRef(props.first);
    const refreshRoute = async () => {
      route.value = await probeDevRoute(true);
    };
    const onFocus = () => {
      void refreshRoute();
    };
    shown = useVoice(() => ({
      components: ["PlanCard"],
      isOffered: true,
      isShown: isSessionShown.value,
      refreshRoute,
      route: route.value,
    }));
    afterRender(
      () => [],
      () => {
        window.addEventListener("focus", onFocus);
        return () => {
          window.removeEventListener("focus", onFocus);
        };
      }
    );
    return () => null;
  }
);

function PlanCard() {
  return (
    <section class="plan card">
      <h2>Pro plan</h2>
      <button class="btn btn-primary" type="button">
        Upgrade
      </button>
    </section>
  );
}

export const TRANSCRIBER: ListedTranscriber = {
  id: "configured",
  name: "Groq Whisper",
  source: "config",
};

export function readyRoute(
  agents: ListedAgent[] = [
    {
      id: "claude",
      hasSettings: false,
      kind: "command",
      name: "Claude Code",
      state: "ready",
    },
  ],
  transcribers: ListedTranscriber[] = [],
  catalog: CatalogAgent[] = []
): DevRouteState {
  return {
    kind: "ready",
    status: {
      agents,
      catalog,
      editor: "vscode",
      follow: null,
      isListing: false,
      marker: STATUS_MARKER,
      transcribers,
      version: TIKSARA_VERSION,
    },
  };
}

export function showVoicePage(route: DevRouteState = readyRoute()): void {
  render(() => (
    <>
      <PlanCard />
      <VoiceProbe first={route} />
    </>
  ));
}

export async function showSession(isShown: boolean): Promise<void> {
  await act(() => {
    isSessionShown.value = isShown;
  });
  await wait(20);
}

export function voice(): Voice {
  if (!shown) {
    throw new Error("The voice probe has not rendered");
  }
  return shown.value;
}

export async function wait(ms: number): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

export async function press(action: () => void): Promise<void> {
  await act(action);
  await wait(20);
}

export async function startRecording(): Promise<void> {
  showVoicePage();
  await press(() => {
    voice().actions.start();
  });
}

export function upgradeButton(): HTMLElement {
  return screen.getByRole("button");
}

function pointAt(element: Element): void {
  Object.defineProperty(document, "elementsFromPoint", {
    configurable: true,
    value: () => [element, document.body, document.documentElement],
  });
}

export async function moveOver(element: Element): Promise<void> {
  pointAt(element);
  await fireEvent.pointerMove(element, { clientX: 40, clientY: 30 });
  await wait(20);
}

export async function scrollUnder(
  element: Element,
  scrolled: Element | Document = document
): Promise<void> {
  pointAt(element);
  await fireEvent.scroll(scrolled);
  await wait(20);
}

export async function hover(element: Element): Promise<void> {
  await moveOver(element);
  await wait(380);
}

export async function click(element: Element): Promise<void> {
  pointAt(element);
  await fireEvent.click(element, { clientX: 40, clientY: 30 });
  await wait(20);
}

export async function recordSaying(...sentences: string[]): Promise<void> {
  await startRecording();
  for (const sentence of sentences) {
    listening().conclude(sentence);
    await wait(1500);
  }
}

export async function stopAndSave(server: () => VoiceServer): Promise<void> {
  await press(() => {
    voice().actions.stop();
  });
  await vi.waitFor(() => {
    expect(server().sessions.get("session-1")?.endedAt).toStrictEqual(
      expect.any(Number)
    );
  });
  await wait(100);
}

export function setUpVoicePage() {
  let server: VoiceServer | null = null;
  beforeEach(() => {
    vi.useFakeTimers();
    fakeVoiceBrowser();
    server = serveVoiceRoute();
  });
  afterEach(() => {
    cleanup();
    shown = null;
    isSessionShown.value = true;
    sessionStorage.clear();
    localStorage.clear();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });
  return {
    server: () => {
      if (!server) {
        throw new Error("The voice route only runs inside a test");
      }
      return server;
    },
  };
}
