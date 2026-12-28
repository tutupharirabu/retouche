import { lazy, Suspense, useSyncExternalStore } from "react";

import type { LayerProps } from "./client/layer";
import { OverlayBoundary } from "./client/shell/portal/overlay-boundary";
import { isLoopbackHostname } from "./host/loopback-host";

const Layer =
  process.env.NODE_ENV === "production"
    ? null
    : lazy(async () => await import("./client/layer"));

function logCrash(error: Error): void {
  console.error("[tiksara] The overlay crashed.", error);
}

export interface TiksaraProps extends LayerProps {
  anyHost?: boolean;
}

function subscribeToNothing(): () => void {
  return () => {};
}

export function Tiksara({ anyHost = false, ...props }: TiksaraProps) {
  const isShown = useSyncExternalStore(
    subscribeToNothing,
    () => anyHost || isLoopbackHostname(location.hostname),
    () => false
  );

  if (!(Layer && isShown)) {
    return null;
  }
  return (
    <OverlayBoundary onCrash={logCrash}>
      <Suspense fallback={null}>
        <Layer {...props} />
      </Suspense>
    </OverlayBoundary>
  );
}
