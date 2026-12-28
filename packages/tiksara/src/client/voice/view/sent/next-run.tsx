import type { VoiceAnalysisPreview } from "../../../../protocol";
import { AlertIcon, EyeIcon, RetryIcon } from "../../../shell/icons";
import { view } from "../../../view/view";
import { useShotImage } from "../../feedback/figure/use-shot";
import { PreviewText } from "../../follow/follow-tray";
import type { Voice } from "../../voice";
import { counted } from "../counted";
import { RETRY_NAME } from "../problem/problem-reason";
import { HeadTool } from "../spots/head-tool";
import { type NextRunAnswer, useNextRun } from "./use-next-run";

export const NEXT_RUN_NAME = "What the next run sends";

const SentShot = view<{ id: string; index: number; voice: Voice }>(
  "SentShot",
  { id: null, index: null, voice: null },
  (props) => {
    const image = useShotImage(
      () => props.voice,
      () => props.id
    );
    return () => {
      const { isLost, url } = image.value;
      const name = `Screenshot ${props.index + 1}`;
      return (
        <li>
          {isLost && <span>{name} didn’t load</span>}
          {url !== undefined && <img alt={name} decoding="async" src={url} />}
        </li>
      );
    };
  }
);

const SentPreview = view<{ preview: VoiceAnalysisPreview; voice: Voice }>(
  "SentPreview",
  { preview: null, voice: null },
  (props) => () => {
    const { images, material, moments, passages, system, textTokens } =
      props.preview;
    return (
      <>
        <p class="dt-voice-sent-counts">
          <span>{counted(passages, "sentence")}</span>
          <span>{counted(moments, "element")}</span>
          <span>{counted(images.length, "screenshot")}</span>
          <span>~{counted(textTokens, "text token")}</span>
        </p>
        {images.length > 0 && (
          <ul class="dt-voice-sent-shots">
            {images.map((id, index) => (
              <SentShot id={id} index={index} key={id} voice={props.voice} />
            ))}
          </ul>
        )}
        <PreviewText label="Instructions for writing cards" text={system} />
        <PreviewText label="Session" text={material} />
      </>
    );
  }
);

const SentBody = view<{
  answer: NextRunAnswer | null;
  isBusy: boolean;
  onRetry: () => void;
  voice: Voice;
}>(
  "SentBody",
  { answer: null, isBusy: null, onRetry: null, voice: null },
  (props) => () => {
    const { answer, isBusy, onRetry, voice } = props;
    if (answer === null || (isBusy && answer.kind === "failed")) {
      return <p class="dt-voice-note">Reading the session…</p>;
    }
    if (answer.kind === "failed") {
      return (
        <div class="dt-voice-analysis" data-state="failed">
          <p class="dt-error" role="alert">
            <AlertIcon />
            <span>{answer.error}</span>
          </p>
          <button class="dt-btn" onClick={onRetry} type="button">
            <RetryIcon />
            <span>{RETRY_NAME}</span>
          </button>
        </div>
      );
    }
    if (answer.preview.passages === 0) {
      return <p class="dt-voice-note">Nothing to send yet.</p>;
    }
    return <SentPreview preview={answer.preview} voice={voice} />;
  }
);

function hasNextRun({ agents, analysis, session }: Voice): boolean {
  return (
    agents !== null &&
    agents.length > 0 &&
    analysis.kind !== "running" &&
    session !== null &&
    session.passages.length > 0
  );
}

const NextRunTray = view<{ voice: Voice }>(
  "NextRunTray",
  { voice: null },
  (props) => {
    const nextRun = useNextRun(() => props.voice);
    return () => {
      const { answer, isBusy, ref, retry } = nextRun.value;
      return (
        <section
          aria-busy={isBusy}
          aria-label={NEXT_RUN_NAME}
          class="dt-voice-sent-body"
          data-busy={isBusy}
          ref={ref}
          tabindex={-1}
        >
          <SentBody
            answer={answer}
            isBusy={isBusy}
            onRetry={retry}
            voice={props.voice}
          />
        </section>
      );
    };
  }
);

export const NextRunTool = view<{ voice: Voice }>(
  "NextRunTool",
  { voice: null },
  (props) => () => {
    if (!hasNextRun(props.voice)) {
      return null;
    }
    return (
      <HeadTool icon={() => <EyeIcon />} name={NEXT_RUN_NAME}>
        <NextRunTray voice={props.voice} />
      </HeadTool>
    );
  }
);
