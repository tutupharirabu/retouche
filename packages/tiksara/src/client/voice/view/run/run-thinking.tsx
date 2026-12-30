import { view } from "../../../view/view";

const THINKING_SHOWN = 220;
const WORD = /\S+\s*/gu;

function tailStart(thinking: string): number {
  const cut = thinking.length - THINKING_SHOWN;
  if (cut <= 0) {
    return 0;
  }
  const space = thinking.indexOf(" ", cut);
  return space === -1 ? cut : space + 1;
}

export const ThinkingTail = view<{ from: number; thinking: string }>(
  "ThinkingTail",
  { from: null, thinking: null },
  (props) => () => {
    const { from, thinking } = props;
    const start = tailStart(thinking);
    const words = [...thinking.slice(start).matchAll(WORD)];
    if (words.length === 0) {
      return null;
    }
    return (
      <div class="dt-voice-run-thinking">
        <p>
          {start > 0 && "…"}
          {words.map((word) => (
            <span class="dt-voice-word" key={from + start + word.index}>
              {word[0]}
            </span>
          ))}
        </p>
      </div>
    );
  }
);
