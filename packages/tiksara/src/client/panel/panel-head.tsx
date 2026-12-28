import { shallowRef, type VNodeChild } from "vue";

import { presence } from "../motion/presence";
import { claimLostFocus } from "../shell/focused-element";
import {
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronUpIcon,
  CloseIcon,
} from "../shell/icons";
import { afterRender } from "../view/after-render";
import { attached } from "../view/attached";
import { view } from "../view/view";

export interface Stepper {
  index: number;
  onStep: (delta: number) => void;
  total: number;
}

export const BACK_TO_OVERRIDES_NAME = "Back to overrides";

export interface Crumb {
  back: { name: string; onBack: () => void } | null;
  isError: boolean;
  stepper: Stepper | null;
  // Each tab has its own crumb: switching tabs fades one out and the other in, instead of sliding the new title past the old back button.
  tab: "review" | "session";
  title: () => VNodeChild;
  tools: (() => VNodeChild) | null;
}

const InspectorSteps = view<Stepper>(
  "InspectorSteps",
  { index: null, onStep: null, total: null },
  (props) => () => {
    const { index, onStep, total } = props;
    return (
      <div class="dt-stepper" {...attached(presence)}>
        <span class="dt-stepper-at">
          {index + 1}/{total}
        </span>
        <button
          aria-label="Previous override"
          class="icon-btn"
          disabled={total < 2}
          onClick={() => {
            onStep(-1);
          }}
          title="Previous override (K)"
          type="button"
        >
          <ChevronUpIcon />
        </button>
        <button
          aria-label="Next override"
          class="icon-btn"
          disabled={total < 2}
          onClick={() => {
            onStep(1);
          }}
          title="Next override (J)"
          type="button"
        >
          <ChevronDownIcon />
        </button>
      </div>
    );
  }
);

function useTitleAfterBack(isBack: () => boolean) {
  const titleRef = shallowRef<HTMLHeadingElement | null>(null);
  let hadBack = isBack();
  afterRender(
    () => [isBack()] as const,
    ([hasBack]) => {
      if (hadBack && !hasBack) {
        claimLostFocus(titleRef.value);
      }
      hadBack = hasBack;
    }
  );
  return titleRef;
}

interface PanelCrumbProps {
  back: Crumb["back"];
  isError: boolean;
  stepper: Stepper | null;
  title: Crumb["title"];
  tools: Crumb["tools"];
}

const PanelCrumb = view<PanelCrumbProps>(
  "PanelCrumb",
  { back: null, isError: null, stepper: null, title: null, tools: null },
  (props) => {
    const titleRef = useTitleAfterBack(() => props.back !== null);
    return () => {
      const { back, isError, stepper, title, tools } = props;
      return (
        <div
          class="dt-crumb"
          data-nested={back !== null}
          {...attached(presence)}
        >
          <div class="dt-crumb-trail">
            {back && (
              <button
                aria-label={back.name}
                class="dt-back"
                onClick={back.onBack}
                {...attached(presence)}
                title={`${back.name} (Esc)`}
                type="button"
              >
                <ChevronLeftIcon />
              </button>
            )}
            <h2
              class="dt-title"
              data-tone={isError ? "error" : undefined}
              ref={titleRef}
              tabindex={-1}
            >
              {title()}
            </h2>
          </div>
          {stepper && <InspectorSteps {...stepper} />}
          {tools?.()}
        </div>
      );
    };
  }
);

interface PanelHeadProps {
  crumb: Crumb;
  onClose: () => void;
  start: () => VNodeChild;
  tools: () => VNodeChild;
}

export const PanelHead = view<PanelHeadProps>(
  "PanelHead",
  { crumb: null, onClose: null, start: null, tools: null },
  (props) => () => {
    const { crumb, onClose, start, tools } = props;
    return (
      <>
        <div class="dt-head-start">{start()}</div>
        <div class="dt-island dt-well">{tools()}</div>
        <button
          aria-label="Close Tiksara panel"
          class="icon-btn dt-close"
          onClick={onClose}
          title="Close (Esc)"
          type="button"
        >
          <CloseIcon />
        </button>
        <PanelCrumb
          back={crumb.back}
          isError={crumb.isError}
          key={crumb.tab}
          stepper={crumb.stepper}
          title={crumb.title}
          tools={crumb.tools}
        />
      </>
    );
  }
);
