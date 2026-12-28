import { attached } from "../../../../view/attached";
import { view } from "../../../../view/view";
import { startOrb } from "./orb-loop";

function start(node: HTMLElement) {
  if (!(node instanceof HTMLCanvasElement)) {
    return;
  }
  const host = node.closest(".dt-voice-orb");
  if (!(host instanceof HTMLElement)) {
    return;
  }
  return startOrb(node, host) ?? undefined;
}

// The orb's body: a shaded sphere when WebGL is there, the flat gradient otherwise.
export const OrbBall = view<Record<string, never>>("OrbBall", {}, () => {
  const isDrawn = "WebGL2RenderingContext" in window;
  return () => (
    <span aria-hidden="true" class="dt-voice-orb-blob">
      {isDrawn && <canvas class="dt-voice-orb-ball" {...attached(start)} />}
    </span>
  );
});
