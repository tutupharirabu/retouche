import { presence } from "../motion/presence";
import { focusNeighbourRow } from "../panel/list/row-keys";
import { attached } from "../view/attached";
import { view } from "../view/view";
import { keyOf, pairOf, placementOf, wantOf } from "./corner-text";
import type { CornerFinding } from "./measure/measure-corners";

interface CornerRowProps {
  finding: CornerFinding;
  onInspect: (element: Element) => void;
}

const CornerRow = view<CornerRowProps>(
  "CornerRow",
  { finding: null, onInspect: null },
  (props) => () => (
    <button
      class="dt-row"
      onClick={() => {
        props.onInspect(props.finding.element);
      }}
      onKeydown={focusNeighbourRow}
      type="button"
    >
      <span class="dt-row-text">{pairOf(props.finding)}</span>
      <span class="dt-row-props">
        <span class="dt-row-names">{placementOf(props.finding)}</span>
      </span>
      <span class="dt-row-change">
        <mark data-change="added">{wantOf(props.finding)}</mark>
      </span>
    </button>
  )
);

interface CornerRowsProps {
  corners: CornerFinding[];
  isCounted: boolean;
  onInspect: (element: Element) => void;
}

export const CornerRows = view<CornerRowsProps>(
  "CornerRows",
  { corners: null, isCounted: null, onInspect: null },
  (props) => () => {
    if (props.corners.length === 0) {
      return null;
    }
    return (
      <section aria-label="Corners" {...attached(presence)}>
        <h3 class="dt-group">
          Corners
          {props.isCounted && (
            <span class="dt-group-count">{props.corners.length}</span>
          )}
        </h3>
        <ul class="dt-list">
          {props.corners.map((finding) => (
            <li key={keyOf(finding)} {...attached(presence)}>
              <CornerRow finding={finding} onInspect={props.onInspect} />
            </li>
          ))}
        </ul>
      </section>
    );
  }
);
