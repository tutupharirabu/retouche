import { shallowRef, type VNodeChild } from "vue";

import { ElementOutline } from "../../dots/element-outline";
import { view } from "../../view/view";

const PointedOutline = view<{
  label: (() => VNodeChild) | null;
  node: Element | null;
}>("PointedOutline", { label: null, node: null }, (props) => {
  const layerRef = shallowRef<HTMLDivElement | null>(null);
  return () => (
    <div aria-hidden="true" class="dt-voice-page" ref={layerRef}>
      <ElementOutline
        kind="pick"
        label={() => props.label?.()}
        layerRef={layerRef}
        node={props.node}
        tone="override"
      />
    </div>
  );
});

export { PointedOutline };
