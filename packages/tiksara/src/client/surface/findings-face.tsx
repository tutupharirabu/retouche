import { presence } from "../motion/presence";
import { CheckIcon } from "../shell/icons";
import { attached } from "../view/attached";
import { view } from "../view/view";
import type { OpenFace } from "./toolbar";

const FindingCount = view<{ count: number }>(
  "FindingCount",
  { count: null },
  (props) => () => {
    const { count } = props;
    if (count === 0) {
      return (
        <span class="dt-count" data-tone="clean">
          <CheckIcon />
        </span>
      );
    }
    return (
      <span class="dt-count">
        <span key={count} {...attached(presence)}>
          {count}
        </span>
      </span>
    );
  }
);

export function findingsFace({
  findings,
  hasConfigError,
}: {
  findings: number;
  hasConfigError: boolean;
}): OpenFace {
  if (hasConfigError) {
    return { face: () => <span class="dt-open-label">Config error</span> };
  }
  return {
    face: () => <FindingCount count={findings} />,
    name: `Open Tiksara: ${findings === 0 ? "nothing" : findings} to review`,
  };
}
