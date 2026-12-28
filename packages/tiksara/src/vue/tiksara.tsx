import {
  createApp,
  defineAsyncComponent,
  onErrorCaptured,
  shallowRef,
  Teleport,
} from "vue";
import type { CSSProperties } from "vue";

import type { LayerProps } from "../client/layer";
import { view } from "../client/view/view";
import { isLoopbackHostname } from "../host/loopback-host";

// Inline, since the overlay's own styles are gone with it, and in system colors,
// which stay readable in light and dark.
const CRASH_STYLE: CSSProperties = {
  all: "initial",
  background: "Canvas",
  border: "1px solid GrayText",
  borderRadius: "8px",
  bottom: "16px",
  color: "CanvasText",
  colorScheme: "light dark",
  font: "13px/1.4 system-ui, sans-serif",
  maxWidth: "calc(100vw - 32px)",
  padding: "8px 12px",
  position: "fixed",
  right: "16px",
  zIndex: 2_147_483_647,
};

function logCrash(error: Error): void {
  console.error("[tiksara] The overlay crashed.", error);
}

const CrashNotice = view<Record<string, never>>("CrashNotice", {}, () => () => (
  <Teleport to="body">
    <div role="status" style={CRASH_STYLE}>
      Tiksara crashed. Reload the page to bring it back.
    </div>
  </Teleport>
));

const Layer =
  process.env.NODE_ENV === "production"
    ? null
    : defineAsyncComponent({
        loader: async () => await import("../client/layer"),
        errorComponent: CrashNotice,
      });

const CrashBoundary = view<{ onCrash: (error: Error) => void }>(
  "OverlayBoundary",
  { onCrash: null },
  (props, { slots }) => {
    const crash = shallowRef<Error | null>(null);
    const capture: Parameters<typeof onErrorCaptured>[0] = (error) => {
      if (crash.value === null) {
        crash.value = error instanceof Error ? error : new Error(String(error));
        props.onCrash(crash.value);
      }
      return false;
    };
    onErrorCaptured(capture);
    return () => (crash.value === null ? slots.default?.() : <CrashNotice />);
  }
);

export interface TiksaraProps extends LayerProps {
  anyHost?: boolean;
}

/**
 * Shows the overlay on a Vue page, in a root of its own, mounted on a detached div so page
 * scans never find it. Import it in development only. Returns what takes the overlay off.
 */
export function mountTiksara(props: TiksaraProps): () => void {
  const { anyHost = false, ...layerProps } = props;
  if (!(Layer !== null && (anyHost || isLoopbackHostname(location.hostname)))) {
    return () => {};
  }
  const container = document.createElement("div");
  const app = createApp(() => (
    <CrashBoundary onCrash={logCrash}>
      <Layer {...layerProps} />
    </CrashBoundary>
  ));
  app.config.errorHandler = (error) => {
    logCrash(error instanceof Error ? error : new Error(String(error)));
  };
  app.mount(container);
  return () => {
    app.unmount();
    container.remove();
  };
}
