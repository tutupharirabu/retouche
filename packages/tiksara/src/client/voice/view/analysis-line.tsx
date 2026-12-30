import { useId } from "vue";

import type {
  VoiceAgent,
  VoiceAnalysisRun,
  VoiceSession,
} from "../../../protocol";
import { pendingPassages } from "../../../voice/session-items";
import { AlertIcon, RetryIcon, UsageIcon } from "../../shell/icons";
import { InfoTip } from "../../shell/info-tip";
import { view } from "../../view/view";
import { PHASE_TRAITS, type Voice } from "../voice";
import { timeAgo, useNow } from "./history/time-ago";
import { RETRY_NAME } from "./problem/problem-reason";
import { RunActivityView } from "./run/run-activity";
import { RunUsage, runTokens } from "./sent/run-usage";
import { ModelTag } from "./settings/agent/model/model-tag";

export const WRITE_NAME = "Write feedback";

interface Failure {
  agent: VoiceAgent;
  error: string;
}

function othersThan(agent: VoiceAgent, voice: Voice) {
  return (voice.agents ?? []).filter(
    ({ id, state }) => id !== agent.id && state !== "signed-out"
  );
}

const OtherAgents = view<{ agent: VoiceAgent; voice: Voice }>(
  "OtherAgents",
  { agent: null, voice: null },
  (props) => () => (
    <>
      {othersThan(props.agent, props.voice).map((other) => (
        <button
          class="dt-voice-link"
          key={other.id}
          onClick={() => {
            props.voice.actions.setPreferences({ agent: other.id });
            props.voice.actions.analyze();
          }}
          type="button"
        >
          <span>Use {other.name}</span>
        </button>
      ))}
    </>
  )
);

const FailedLine = view<{ failure: Failure; voice: Voice }>(
  "FailedLine",
  { failure: null, voice: null },
  (props) => () => {
    const { failure, voice } = props;
    const recorded = voice.session?.analysis;
    const hasUsage = Boolean(recorded?.runs.at(-1)?.usage);
    return (
      <div class="dt-voice-analysis" data-state="failed">
        <p class="dt-error" role="alert">
          <AlertIcon />
          <span>{failure.error}</span>
        </p>
        <button class="dt-btn" onClick={voice.actions.analyze} type="button">
          <RetryIcon />
          <span>{RETRY_NAME}</span>
        </button>
        <OtherAgents agent={failure.agent} voice={voice} />
        {recorded !== undefined && recorded.error !== null && hasUsage && (
          <p class="dt-voice-usage">
            <RunUsage runs={recorded.runs} />
          </p>
        )}
      </div>
    );
  }
);

const RunFacts = view<{ agent: VoiceAgent; tokens: string | null }>(
  "RunFacts",
  { agent: null, tokens: null },
  (props) => () => (
    <span class="dt-voice-run-facts">
      <span>{props.agent.name}</span>
      {props.tokens !== null && (
        <span class="dt-voice-run-tokens">
          <UsageIcon />
          {props.tokens}
        </span>
      )}
    </span>
  )
);

const WrittenAt = view<{ at: number }>("WrittenAt", { at: null }, (props) => {
  const now = useNow();
  return () => (
    <p class="dt-voice-written">
      <time datetime={new Date(props.at).toISOString()}>
        {timeAgo(props.at, now.value)}
      </time>
    </p>
  );
});

// The model and every count, behind the run line.
const RunDetails = view<{ agent: VoiceAgent; runs: VoiceAnalysisRun[] }>(
  "RunDetails",
  { agent: null, runs: null },
  (props) => () => {
    const { agent, runs } = props;
    const model = runs.at(-1)?.model ?? null;
    return (
      <span class="dt-voice-run-details">
        {model !== null && (
          <span class="dt-voice-usage-line">
            <ModelTag agentId={agent.id} id={model} />
          </span>
        )}
        <RunUsage runs={runs} />
      </span>
    );
  }
);

interface WrittenRun {
  agent: VoiceAgent;
  at: number;
  // It read what was said and no card is left of it, not even a dismissed one.
  isEmpty: boolean;
  runs: VoiceAnalysisRun[];
}

// The last run that wrote feedback, or null while none has, or when it failed.
export function writtenRun({
  analysis,
  dismissed,
  feedback,
}: VoiceSession): WrittenRun | null {
  const { agent, at, error, runs } = analysis;
  const isEmpty = feedback.length === 0 && dismissed.length === 0;
  return agent === null || at === null || error !== null
    ? null
    : { agent, at, isEmpty, runs };
}

// Sits in the conversation under the replies the run wrote, so what is said afterwards lands below it.
export const WrittenRunLine = view<{ run: WrittenRun }>(
  "WrittenRunLine",
  { run: null },
  (props) => {
    const tipId = useId();
    return () => {
      const { agent, at, isEmpty, runs } = props.run;
      const facts = () => (
        <RunFacts
          agent={agent}
          tokens={runTokens(runs.at(-1)?.usage ?? null)}
        />
      );
      return (
        <div class="dt-voice-written-run">
          {isEmpty && (
            <p class="dt-voice-note">No change found in what you said.</p>
          )}
          <div class="dt-voice-analysis" data-state="done">
            {runs.length === 0 ? (
              facts()
            ) : (
              <InfoTip about={agent.name} id={tipId} label={facts}>
                <RunDetails agent={agent} runs={runs} />
              </InfoTip>
            )}
          </div>
          <WrittenAt at={at} />
        </div>
      );
    };
  }
);

function failureOf(voice: Voice): Failure | null {
  const { analysis, session } = voice;
  if (analysis.kind === "failed") {
    return analysis;
  }
  const run = session?.analysis;
  if (!run || run.agent === null || run.error === null) {
    return null;
  }
  return { agent: run.agent, error: run.error };
}

const WriteButton = view<{ voice: Voice }>(
  "WriteButton",
  { voice: null },
  (props) => () => (
    <button
      class="dt-btn"
      data-variant="primary"
      onClick={props.voice.actions.analyze}
      type="button"
    >
      <span>{WRITE_NAME}</span>
    </button>
  )
);

export const AnalysisLine = view<{ voice: Voice }>(
  "AnalysisLine",
  { voice: null },
  (props) => () => {
    const { agents, analysis, phase, session } = props.voice;
    if (agents === null || agents.length === 0 || session === null) {
      return null;
    }
    if (analysis.kind === "running") {
      return <RunActivityView agent={analysis.agent} feed={props.voice.run} />;
    }
    const failure = failureOf(props.voice);
    if (failure !== null) {
      return <FailedLine failure={failure} voice={props.voice} />;
    }
    const isAskable =
      writtenRun(session) === null &&
      !PHASE_TRAITS[phase].isUnderway &&
      !props.voice.isSettling &&
      pendingPassages(session).length > 0;
    return isAskable ? <WriteButton voice={props.voice} /> : null;
  }
);
