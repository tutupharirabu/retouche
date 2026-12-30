import { view } from "../../../../../view/view";
import { PROVIDER_MARKS } from "./provider-marks";

function initialOf(lab: string): string {
  return /[a-z0-9]/iu.exec(lab)?.[0]?.toUpperCase() ?? "";
}

interface ProviderLogoProps {
  lab: string | undefined;
}

// An unknown maker keeps the slot so names line up.
export const ProviderLogo = view<ProviderLogoProps>(
  "ProviderLogo",
  { lab: null },
  (props) => () => {
    if (props.lab === undefined) {
      return <span aria-hidden="true" class="dt-model-logo" />;
    }
    const mark = PROVIDER_MARKS.get(props.lab);
    return (
      <svg
        aria-hidden="true"
        class="dt-model-logo"
        fill="currentColor"
        fill-rule="evenodd"
        viewBox="0 0 24 24"
      >
        {mark === undefined ? (
          <>
            <rect
              fill="none"
              height="21"
              rx="6"
              stroke="currentColor"
              stroke-opacity="0.45"
              stroke-width="1.5"
              width="21"
              x="1.5"
              y="1.5"
            />
            <text
              dy="0.35em"
              font-size="12"
              font-weight="600"
              text-anchor="middle"
              x="12"
              y="12"
            >
              {initialOf(props.lab)}
            </text>
          </>
        ) : (
          mark.paths.map((path) => <path d={path} key={path} />)
        )}
      </svg>
    );
  }
);
