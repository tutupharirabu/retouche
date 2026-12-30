import { onBeforeUnmount, onMounted, shallowRef, Teleport } from "vue";

import { registerOverlayFont } from "../../theme/overlay-font";
import { view } from "../../view/view";
import { stopEventsAtHost, WIDGET_MARKER } from "../widget-events";

export const ShadowPortal = view<{ styles: string }>(
  "ShadowPortal",
  { styles: null },
  (props, { slots }) => {
    const host = document.createElement("div");
    host.setAttribute(WIDGET_MARKER, "");
    stopEventsAtHost(host);
    const root = shallowRef<ShadowRoot | null>(null);
    onMounted(() => {
      registerOverlayFont();
      document.body.append(host);
      root.value = host.attachShadow({ mode: "open" });
    });
    onBeforeUnmount(() => {
      host.remove();
    });
    return () =>
      root.value && (
        <Teleport to={root.value}>
          <style>{props.styles}</style>
          {slots.default?.()}
        </Teleport>
      );
  }
);
