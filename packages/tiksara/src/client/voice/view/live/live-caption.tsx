import { shallowRef, type VNodeChild, watch } from "vue";

import { attached } from "../../../view/attached";
import { view } from "../../../view/view";
import { useHeldSpace } from "../../page/use-held-space";
import type { VoiceFeed } from "../../voice";
import { captionPresence } from "../run/card-landing";
import { useLive } from "./live-values";

const BAR_TAIL = 90;
const WORD_GAPS = /\s+/;
const STAGGER = { most: 35, span: 900 } as const;
const INSTALLING = "Downloading the language…";
const WORD_CHARACTER = /[\p{L}\p{N}]/u;

function heardWords({ interim }: { interim: string }): string {
  return WORD_CHARACTER.test(interim) ? interim : "";
}

interface SpaceHintProps {
  isHeld: boolean;
}

export const SpaceHint = view<SpaceHintProps>(
  "SpaceHint",
  { isHeld: null },
  (props) => () => {
    if (props.isHeld) {
      return <>Outline hidden</>;
    }
    return (
      <>
        Hold <kbd>Space</kbd> to hide outline
      </>
    );
  }
);

interface TickerProps {
  feed: VoiceFeed;
  idle: () => VNodeChild;
}

// The last words heard on one line, or `idle` until some are.
export const Ticker = view<TickerProps>(
  "Ticker",
  { feed: null, idle: null },
  (props) => {
    const tail = useLive(
      () => props.feed,
      (live) => heardWords(live).slice(-BAR_TAIL)
    );
    const isInstalling = useLive(
      () => props.feed,
      (live) => live.isInstalling
    );
    return () => {
      const text = tail.value;
      if (text !== "") {
        return (
          <span aria-hidden="true" class="dt-voice-ticker">
            <span>{text}</span>
          </span>
        );
      }
      return (
        <span aria-hidden="true" class="dt-voice-ticker" data-idle="true">
          <span>{isInstalling.value ? INSTALLING : props.idle()}</span>
        </span>
      );
    };
  }
);

interface BarCaptionProps {
  feed: VoiceFeed;
}

export const BarCaption = view<BarCaptionProps>(
  "BarCaption",
  { feed: null },
  (props) => {
    const isHeld = useHeldSpace(() => true);
    return () => (
      <Ticker
        feed={props.feed}
        idle={() => <SpaceHint isHeld={isHeld.value} />}
      />
    );
  }
);

interface ShownWord {
  delay: number;
  key: string;
  text: string;
}

// A streamed word arrives in pieces and punctuation lands after it: a word that only grew or shrank stays the same word.
function isSameWord(word: string, before: string): boolean {
  return word.startsWith(before) || before.startsWith(word);
}

// Only a word new to the caption blurs in; one already shown keeps its key and delay, so its animation never restarts.
function shownWords(words: string[], before: ShownWord[]): ShownWord[] {
  const kept = words.map((word, index) => {
    const old = before[index];
    return old && isSameWord(word, old.text) ? { ...old, text: word } : null;
  });
  const fresh = kept.filter((word) => word === null).length;
  const stagger = Math.min(STAGGER.most, STAGGER.span / Math.max(1, fresh));
  let rank = 0;
  return words.map(
    (word, index) =>
      kept[index] ?? {
        delay: stagger * rank++,
        key: `${index}:${word}`,
        text: word,
      }
  );
}

interface LiveCaptionProps {
  feed: VoiceFeed;
}

export const LiveCaption = view<LiveCaptionProps>(
  "LiveCaption",
  { feed: null },
  (props) => {
    const interim = useLive(() => props.feed, heardWords);
    const isInstalling = useLive(
      () => props.feed,
      (live) => live.isInstalling
    );
    const reveal = shallowRef<{ text: string; words: ShownWord[] }>({
      text: "",
      words: [],
    });
    watch(
      interim,
      (text) => {
        const words = text.split(WORD_GAPS).filter(Boolean);
        reveal.value = { text, words: shownWords(words, reveal.value.words) };
      },
      { immediate: true }
    );
    return () => {
      const isQuiet = interim.value === "";
      const quiet = isInstalling.value ? INSTALLING : "Listening…";
      return (
        <p class="dt-voice-caption">
          {!isQuiet && (
            <span class="dt-voice-said" {...attached(captionPresence)}>
              {reveal.value.words.map(({ delay, key, text }) => (
                <span
                  class="dt-voice-word"
                  key={key}
                  style={{ animationDelay: `${delay}ms` }}
                >
                  {text}{" "}
                </span>
              ))}
            </span>
          )}
          <span aria-hidden="true" class="dt-voice-caret" />
          {isQuiet && (
            <span class="dt-voice-shimmer dt-voice-quiet">{quiet}</span>
          )}
        </p>
      );
    };
  }
);
