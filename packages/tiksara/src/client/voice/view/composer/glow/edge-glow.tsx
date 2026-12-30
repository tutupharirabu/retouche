import { shallowRef, Teleport } from "vue";

import { REDUCED_MOTION } from "../../../../styles/tokens";
import { afterRender } from "../../../../view/after-render";
import { attached } from "../../../../view/attached";
import { view } from "../../../../view/view";
import type { VoiceFeed } from "../../../voice";
import { type GlowLoop, startGlow } from "./glow-loop";

const GlowCanvas = view<{
  anchor: HTMLElement;
  feed: VoiceFeed;
  isOn: boolean;
}>("GlowCanvas", { anchor: null, feed: null, isOn: null }, (props) => {
  const glow = shallowRef<GlowLoop | null>(null);
  afterRender(
    () => [props.isOn],
    ([isOn]) => {
      glow.value?.turn(isOn);
    }
  );
  return () => {
    const { anchor, feed } = props;
    const surface = anchor.closest(".dt-surface");
    const stage = anchor.closest(".dt-stage");
    if (!(surface instanceof HTMLElement && stage instanceof HTMLElement)) {
      return null;
    }
    const start = (node: HTMLElement) => {
      if (!(node instanceof HTMLCanvasElement)) {
        return;
      }
      const loop = startGlow(node, { anchor, feed, surface });
      glow.value = loop;
      return () => {
        loop?.stop();
        glow.value = null;
      };
    };
    return (
      <Teleport to={stage}>
        <canvas
          aria-hidden="true"
          class="dt-voice-glow-canvas"
          {...attached(start)}
        />
      </Teleport>
    );
  };
});

export const EdgeGlow = view<{ feed: VoiceFeed; isOn: boolean }>(
  "EdgeGlow",
  { feed: null, isOn: null },
  (props) => {
    const anchor = shallowRef<HTMLElement | null>(null);
    const isDrawn =
      "WebGL2RenderingContext" in window && !matchMedia(REDUCED_MOTION).matches;
    const attachRoot = (root: HTMLElement) => {
      anchor.value = root;
      const feed = props.feed;
      const show = () => {
        root.style.setProperty("--level", feed.read().level.toFixed(2));
      };
      show();
      const unsubscribe = feed.subscribe(show);
      return () => {
        unsubscribe();
        anchor.value = null;
      };
    };
    return () => {
      const current = anchor.value;
      return (
        <div
          aria-hidden="true"
          class="dt-voice-glow"
          data-on={props.isOn}
          {...attached(attachRoot)}
        >
          {isDrawn && current !== null && (
            <GlowCanvas anchor={current} feed={props.feed} isOn={props.isOn} />
          )}
        </div>
      );
    };
  }
);
