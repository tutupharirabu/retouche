import {
  computed,
  nextTick,
  type Ref,
  shallowRef,
  type VNodeChild,
  watch,
} from "vue";

import type { LineRange } from "../../protocol";
import { glideHeight } from "../motion/height-glide";
import { ChevronDownIcon, ChevronUpIcon } from "../shell/icons";
import { afterRender } from "../view/after-render";
import { view } from "../view/view";
import {
  type CodeMarks,
  type Edge,
  hiddenLines,
  type Revealed,
  type SourceReading,
  shownLines,
} from "./source-reading";
import { LineText } from "./syntax/line-text";

const NOTHING_REVEALED: Revealed = { above: false, below: false };

const EDGE_ICONS: Record<Edge, () => VNodeChild> = {
  above: () => <ChevronUpIcon />,
  below: () => <ChevronDownIcon />,
};

function useCenteredLine(viewRef: Readonly<Ref<HTMLPreElement | null>>) {
  const targetRef = shallowRef<HTMLSpanElement | null>(null);

  afterRender(
    () => [viewRef],
    () => {
      const scroller = viewRef.value;
      const line = targetRef.value?.getBoundingClientRect();
      if (!(scroller && line)) {
        return;
      }
      const offset = line.top - scroller.getBoundingClientRect().top;
      scroller.scrollTop += offset - (scroller.clientHeight - line.height) / 2;
    }
  );

  return targetRef;
}

function useScrollInBounds(viewRef: Readonly<Ref<HTMLPreElement | null>>) {
  afterRender(
    () => [viewRef],
    () => {
      const scroller = viewRef.value;
      if (!scroller || typeof ResizeObserver === "undefined") {
        return;
      }
      // WebKit keeps a scroll the user made past the new end when a scroller grows.
      const observer = new ResizeObserver(() => {
        const top = scroller.scrollHeight - scroller.clientHeight;
        const left = scroller.scrollWidth - scroller.clientWidth;
        if (scroller.scrollTop > top) {
          scroller.scrollTop = top;
        }
        if (scroller.scrollLeft > left) {
          scroller.scrollLeft = left;
        }
      });
      observer.observe(scroller);
      return () => {
        observer.disconnect();
      };
    }
  );
}

function lineLabel(number: number, inserted: LineRange | null): string {
  if (inserted === null || number < inserted.start) {
    return String(number);
  }
  const count = inserted.end - inserted.start + 1;
  return number > inserted.end ? String(number - count) : "+";
}

const SourceLines = view<{
  marks: CodeMarks;
  reading: SourceReading;
  shown: LineRange;
  viewRef: Ref<HTMLPreElement | null>;
}>(
  "SourceLines",
  { marks: null, reading: null, shown: null, viewRef: null },
  (props) => {
    const targetRef = useCenteredLine(props.viewRef);
    useScrollInBounds(props.viewRef);
    return () => {
      const { marks, reading, shown } = props;
      const { firstLine, focus, inserted, lines, marked, pattern } = reading;
      const isFileWide = marks.scope === "file";
      return (
        <pre class="dt-code" ref={props.viewRef}>
          <code class="dt-code-lines">
            {lines.slice(shown.start - 1, shown.end).map((line, index) => {
              const number = shown.start + index;
              const isMarked =
                marked !== null &&
                number >= marked.start &&
                number <= marked.end;
              return (
                <span
                  class="dt-line"
                  data-marked={isMarked}
                  key={number}
                  ref={number === focus?.start ? targetRef : undefined}
                >
                  <span class="dt-line-number">
                    {lineLabel(firstLine - 1 + number, inserted)}
                  </span>
                  <span>
                    <LineText
                      change={marks.change}
                      line={line}
                      pattern={isMarked || isFileWide ? pattern : null}
                    />
                  </span>
                </span>
              );
            })}
          </code>
        </pre>
      );
    };
  }
);

const EdgeExpander = view<{
  edge: Edge;
  hidden: number;
  onReveal: (edge: Edge) => void;
}>(
  "EdgeExpander",
  { edge: null, hidden: null, onReveal: null },
  (props) => () => {
    const { edge, hidden, onReveal } = props;
    if (hidden === 0) {
      return null;
    }
    const noun = hidden === 1 ? "line" : "lines";
    return (
      <span class="dt-expand-reach">
        <button
          aria-label={`Show ${hidden} more ${noun} ${edge}`}
          class="dt-expand-pill"
          onClick={() => {
            onReveal(edge);
          }}
          type="button"
        >
          {EDGE_ICONS[edge]()}
          <span>
            {hidden} {noun}
          </span>
        </button>
      </span>
    );
  }
);

async function finishReveal({
  before,
  edge,
  fromBottom,
  scroller,
}: {
  before: number;
  edge: Edge;
  fromBottom: number;
  scroller: HTMLPreElement;
}) {
  await nextTick();
  void glideHeight(scroller, before);
  if (edge === "above") {
    scroller.scrollTop = scroller.scrollHeight - fromBottom;
  }
  scroller.focus({ preventScroll: true });
}

function useRevealedLines(
  reading: () => SourceReading,
  excerptKey: () => string,
  viewRef: Readonly<Ref<HTMLPreElement | null>>
) {
  const revealed = shallowRef<Revealed>(NOTHING_REVEALED);
  watch(excerptKey, () => {
    revealed.value = NOTHING_REVEALED;
  });
  const shown = computed(() => shownLines(reading(), revealed.value));
  const hidden = (edge: Edge) =>
    hiddenLines({
      edge,
      lineCount: reading().lines.length,
      shown: shown.value,
    });

  const reveal = (edge: Edge) => {
    const scroller = viewRef.value;
    const before = scroller?.getBoundingClientRect().height ?? 0;
    const fromBottom = scroller
      ? scroller.scrollHeight - scroller.scrollTop
      : 0;
    revealed.value = { ...revealed.value, [edge]: true };
    if (!scroller) {
      return;
    }
    void finishReveal({ before, edge, fromBottom, scroller });
  };

  return { hidden, reveal, shown };
}

export const SourceView = view<{
  action?: () => VNodeChild;
  marks: CodeMarks;
  reading: SourceReading;
}>("SourceView", { action: null, marks: null, reading: null }, (props) => {
  const viewRef = shallowRef<HTMLPreElement | null>(null);
  const excerptKey = computed(() => {
    const { excerpt } = props.reading;
    return excerpt === null ? "file" : `${excerpt.start}-${excerpt.end}`;
  });
  const { hidden, reveal, shown } = useRevealedLines(
    () => props.reading,
    () => excerptKey.value,
    viewRef
  );
  return () => {
    const above = hidden("above");
    const below = hidden("below");
    return (
      <div class="dt-code-frame">
        {above > 0 && (
          <div class="dt-expand" data-edge="above">
            <EdgeExpander edge="above" hidden={above} onReveal={reveal} />
          </div>
        )}
        <SourceLines
          key={excerptKey.value}
          marks={props.marks}
          reading={props.reading}
          shown={shown.value}
          viewRef={viewRef}
        />
        {(below > 0 || props.action !== undefined) && (
          <div class="dt-expand" data-edge="below">
            <EdgeExpander edge="below" hidden={below} onReveal={reveal} />
            {props.action?.()}
          </div>
        )}
      </div>
    );
  };
});
