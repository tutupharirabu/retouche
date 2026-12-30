import type { CornerMisfit } from "../../rules/corner-fit";
import { view } from "../view/view";
import { pixels, pixelsOf } from "./corner-text";

const WIDTH = 320;
const HEIGHT = 150;
const LEFT = 14;
const TOP = 26;
const REACH = 96;
const MAX_SCALE = 4;
const GAP = 10;
const INSET_REACH = 56;

interface Drawing {
  container: string;
  element: string;
  fill: string;
  fits: string;
  inset: { line: string; x: number };
  labels: { container: number; element: number };
  origin: { x: number; y: number };
}

function drawingOf({ curve, inset, radius, wanted }: CornerMisfit): Drawing {
  const largest = Math.max(
    curve,
    inset.x + Math.max(radius, wanted.x),
    inset.y + Math.max(radius, wanted.y),
    1
  );
  const scale = Math.min(
    MAX_SCALE,
    REACH / largest,
    INSET_REACH / Math.max(inset.x, inset.y, 1)
  );
  const outer = curve * scale;
  const x = LEFT + inset.x * scale;
  const y = TOP + inset.y * scale;
  const r = radius * scale;
  const fit = { x: wanted.x * scale, y: wanted.y * scale };
  const edge = `M ${x} ${HEIGHT} V ${y + r} A ${r} ${r} 0 0 1 ${x + r} ${y} H ${WIDTH}`;
  return {
    container: `M ${LEFT} ${HEIGHT} V ${TOP + outer} A ${outer} ${outer} 0 0 1 ${LEFT + outer} ${TOP} H ${WIDTH}`,
    element: edge,
    fill: `${edge} V ${HEIGHT} Z`,
    fits: `M ${x} ${y + Math.max(r, fit.y)} V ${y + fit.y} A ${fit.x} ${fit.y} 0 0 1 ${x + fit.x} ${y} H ${x + Math.max(r, fit.x)}`,
    inset: { line: `M ${LEFT} ${HEIGHT - 14} H ${x}`, x },
    labels: {
      container: LEFT + outer + GAP,
      element: x + Math.max(r, fit.x) + GAP,
    },
    origin: { x, y },
  };
}

interface Label {
  name: string;
  tone: "container" | "element" | "fits" | "inset";
  value: string;
  x: number;
  y: number;
}

function labelsOf(misfit: CornerMisfit, drawing: Drawing): Label[] {
  const { labels, origin } = drawing;
  return [
    {
      name: "container",
      tone: "container",
      value: pixels(misfit.curve),
      x: labels.container,
      y: TOP - GAP,
    },
    {
      name: "this corner",
      tone: "element",
      value: pixels(misfit.radius),
      x: labels.element,
      y: origin.y + 20,
    },
    {
      name: "fits",
      tone: "fits",
      value: `${pixelsOf(misfit.wanted)} ±1px`,
      x: labels.element,
      y: origin.y + 38,
    },
    {
      name: "inset",
      tone: "inset",
      value: pixelsOf(misfit.inset),
      x: drawing.inset.x + GAP,
      y: HEIGHT - 10,
    },
  ];
}

interface CornerDrawingProps {
  misfit: CornerMisfit;
  summary: string;
}

export const CornerDrawing = view<CornerDrawingProps>(
  "CornerDrawing",
  { misfit: null, summary: null },
  (props) => () => {
    const { misfit, summary } = props;
    const drawing = drawingOf(misfit);
    return (
      <svg
        aria-label={summary}
        class="dt-corner-drawing"
        role="img"
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      >
        <path class="dt-corner-container" d={drawing.container} />
        <path class="dt-corner-fill" d={drawing.fill} />
        <path class="dt-corner-element" d={drawing.element} />
        <path class="dt-corner-fits" d={drawing.fits} />
        <path class="dt-corner-inset" d={drawing.inset.line} />
        <g class="dt-corner-labels">
          {labelsOf(misfit, drawing).map(({ name, tone, value, x, y }) => (
            <text class={`dt-corner-label-${tone}`} key={name} x={x} y={y}>
              <tspan class="dt-corner-value">{value}</tspan> {name}
            </text>
          ))}
        </g>
      </svg>
    );
  }
);
