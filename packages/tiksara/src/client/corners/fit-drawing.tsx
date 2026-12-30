import { view } from "../view/view";
import { CornerDrawing } from "./corner-drawing";
import { placementOf, wantOf } from "./corner-text";
import type { CornerFinding } from "./measure/measure-corners";

interface FitDrawingProps {
  finding: CornerFinding;
}

export const FitDrawing = view<FitDrawingProps>(
  "FitDrawing",
  { finding: null },
  (props) => () => {
    const { misfit } = props.finding;
    return (
      <div class="dt-corner-figure">
        <CornerDrawing
          misfit={misfit}
          summary={`${placementOf(props.finding)}, ${wantOf(props.finding)}`}
        />
        {misfit.profile && (
          <p class="dt-diff-note">
            {misfit.profile.inner} in a {misfit.profile.outer} corner
          </p>
        )}
      </div>
    );
  }
);
