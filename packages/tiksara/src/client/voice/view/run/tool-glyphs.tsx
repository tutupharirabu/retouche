import type { VNodeChild } from "vue";

import type { RunToolState, ToolAct } from "../../../../voice/analysis-wire";
import { Svg } from "../../../shell/icons";
import { view } from "../../../view/view";

const ACT_PATHS: Record<ToolAct, () => VNodeChild> = {
  edit: () => <path d="M14.5 5.5l4 4L9 19H5v-4z" />,
  fetch: () => (
    <>
      <circle cx="12" cy="12" r="7.5" />
      <path d="M4.5 12h15M12 4.5c2.4 2.6 2.4 12.4 0 15M12 4.5c-2.4 2.6-2.4 12.4 0 15" />
    </>
  ),
  other: () => <path d="M12 4l7 4v8l-7 4-7-4V8zM5 8l7 4 7-4M12 12v8" />,
  read: () => <path d="M7 4h7l4 4v12H7zM10 12.5h5M10 16h5" />,
  run: () => <path d="M5.5 7.5 10 12l-4.5 4.5M12.5 17h6" />,
  search: () => (
    <>
      <circle cx="11" cy="11" r="5.5" />
      <path d="m19 19-3.8-3.8" />
    </>
  ),
  think: () => (
    <path d="M9.5 17.5h5M10.5 20.5h3M12 3.5a5.5 5.5 0 0 0-3 10.1v1.9h6v-1.9a5.5 5.5 0 0 0-3-10.1z" />
  ),
};

const OUTCOME_PATHS: Record<Exclude<RunToolState, "running">, string> = {
  done: "M6 12.5l4 4L18 8",
  failed: "M12 6.5v6.5M12 17.5v.01",
};

export const ActGlyph = view<{ act: ToolAct }>(
  "ActGlyph",
  { act: null },
  (props) => () => <Svg>{ACT_PATHS[props.act]()}</Svg>
);

export const OutcomeBadge = view<{ state: RunToolState }>(
  "OutcomeBadge",
  { state: null },
  (props) => () => {
    const { state } = props;
    return state === "running" ? null : (
      <span class="dt-voice-chip-badge">
        <svg
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          stroke-linecap="round"
          stroke-linejoin="round"
          stroke-width="3"
          viewBox="0 0 24 24"
        >
          <path d={OUTCOME_PATHS[state]} pathLength={1} />
        </svg>
      </span>
    );
  }
);
