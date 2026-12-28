import { type InjectionKey, provide, type Ref, shallowRef } from "vue";

import type { Theme } from "../../../theme";
import { attached } from "../../view/attached";
import { view } from "../../view/view";

/** Where popups are drawn, above the rest of the overlay. */
export const PopupContainer: InjectionKey<Readonly<Ref<HTMLElement | null>>> =
  Symbol("PopupContainer");

interface OverlayRootProps {
  keys: (root: HTMLElement) => () => void;
  theme: Theme;
}

export const OverlayRoot = view<OverlayRootProps>(
  "OverlayRoot",
  { keys: null, theme: null },
  (props, { slots }) => {
    const popups = shallowRef<HTMLElement | null>(null);
    provide(PopupContainer, popups);
    return () => (
      <div
        class="dt"
        data-theme={props.theme}
        {...attached((root) => props.keys(root))}
      >
        {slots.default?.()}
        <div class="dt-popups" ref={popups} />
      </div>
    );
  }
);
