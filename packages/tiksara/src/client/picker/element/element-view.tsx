import { CornerFit } from "../../corners/corner-fit";
import { measuredCornerOf } from "../../corners/measure/measured-corner";
import { CodeSection } from "../../inspector/code-section";
import { useInstanceSites } from "../../inspector/use-instance-sites";
import { presence } from "../../motion/presence";
import { elementTag } from "../../panel/element-names";
import type { DevRouteState } from "../../route/use-dev-route";
import { attached } from "../../view/attached";
import { view } from "../../view/view";
import { ElementTypography, rendersText } from "./element-typography";
import { useComponentName } from "./located-sites";

export const ElementView = view<{
  components: readonly string[];
  element: Element;
  route: DevRouteState;
}>("ElementView", { components: null, element: null, route: null }, (props) => {
  const sites = useInstanceSites(
    () => props.element,
    () => props.components
  );
  const owner = useComponentName(() => props.element);
  return () => {
    const { components, element, route } = props;
    const tag = `<${element.localName}>`;
    // The corner drawn below is what such an element is inspected for: a note that it has no typography is noise.
    const isCornerOnly =
      !rendersText(element) && measuredCornerOf(element) !== null;
    return (
      <div class="dt-inspector" {...attached(presence)}>
        <header class="dt-inspector-head">
          <h2 tabindex={-1}>{elementTag(owner.value, element.localName)}</h2>
          {owner.value !== null && <span class="dt-chip">{tag}</span>}
        </header>
        {!isCornerOnly && <ElementTypography element={element} />}
        <CornerFit
          components={components}
          element={element}
          route={route}
          sites={sites.value}
        />
        <CodeSection
          facts={null}
          isHolding={false}
          route={route}
          sites={sites.value}
        />
      </div>
    );
  };
});
