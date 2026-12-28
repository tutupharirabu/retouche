import { shallowRef } from "vue";

import { clock } from "../../../../clock";
import type { VoiceAgent } from "../../../../protocol";
import type { RunToolState } from "../../../../voice/analysis-wire";
import { presence } from "../../../motion/presence";
import { afterRender } from "../../../view/after-render";
import { attached } from "../../../view/attached";
import { useStore } from "../../../view/use-store";
import { view } from "../../../view/view";
import type {
  RunActivity,
  RunFeed,
  RunTool,
} from "../../session/sync/analysis-run";
import { ModelTag } from "../settings/agent/model/model-tag";
import { draftPresence } from "./card-landing";
import { draftTitles } from "./run-drafts";
import { ThinkingTail } from "./run-thinking";
import { ActGlyph, OutcomeBadge } from "./tool-glyphs";

export const RUN_TOOLS_NAME = "What the agent looked at";
export const RUN_DRAFTS_NAME = "Cards drafted so far";
export const TOOL_STATE_NAMES: Record<RunToolState, string> = {
  done: "Done",
  failed: "Failed",
  running: "Running",
};

const TOOLS_SHOWN = 4;
const TICK_MS = 1000;

function statusOf(activity: RunActivity | null, drafts: number): string {
  if (activity === null) {
    return "Starting";
  }
  if (activity.answer !== "") {
    return drafts > 0 ? `Writing card ${drafts}` : "Writing feedback";
  }
  if (activity.tools.some(({ state }) => state === "running")) {
    return "Looking at the code";
  }
  if (activity.thinking !== "") {
    return "Thinking";
  }
  return activity.model === null ? "Starting" : "Reading the session";
}

const Elapsed = view<{ since: number }>("Elapsed", { since: null }, (props) => {
  const now = shallowRef(Date.now());
  afterRender(
    () => [],
    () => {
      const timer = setInterval(() => {
        now.value = Date.now();
      }, TICK_MS);
      return () => {
        clearInterval(timer);
      };
    }
  );
  return () => (
    <time class="dt-voice-run-time">{clock(now.value - props.since)}</time>
  );
});

export const ToolList = view<{ tools: RunTool[] }>(
  "ToolList",
  { tools: null },
  (props) => () => (
    <ol aria-label={RUN_TOOLS_NAME} class="dt-voice-run-tools">
      {props.tools.slice(-TOOLS_SHOWN).map(({ act, id, state, title }) => (
        <li data-act={act} data-state={state} key={id} {...attached(presence)}>
          <span
            aria-label={TOOL_STATE_NAMES[state]}
            class="dt-voice-chip"
            role="img"
          >
            <ActGlyph act={act} />
            <OutcomeBadge state={state} />
          </span>
          <span class={state === "running" ? "dt-voice-shimmer" : undefined}>
            {title}
          </span>
        </li>
      ))}
    </ol>
  )
);

const DraftList = view<{ titles: string[] }>(
  "DraftList",
  { titles: null },
  (props) => () => (
    <ol aria-label={RUN_DRAFTS_NAME} class="dt-voice-run-drafts">
      {props.titles.map((title, index) => (
        <li key={index} {...attached(draftPresence)}>
          {title}
        </li>
      ))}
    </ol>
  )
);

export const RunActivityView = view<{ agent: VoiceAgent; feed: RunFeed }>(
  "RunActivityView",
  { agent: null, feed: null },
  (props) => {
    const activity = useStore(
      (onChange) => props.feed.subscribe(onChange),
      () => props.feed.read(),
      () => props.feed
    );
    return () => {
      const current = activity.value;
      const titles = draftTitles(current?.answer ?? "");
      const status = statusOf(current, titles.length);
      return (
        <div class="dt-voice-run" data-state="running">
          <p class="dt-voice-run-head">
            <span class="dt-voice-run-status" key={status}>
              <span class="dt-voice-shimmer">{status}</span>
            </span>
            <span class="dt-voice-run-facts">
              <span>{props.agent.name}</span>
              {current !== null && current.model !== null && (
                <ModelTag agentId={props.agent.id} id={current.model} />
              )}
              {current !== null && <Elapsed since={current.startedAt} />}
            </span>
          </p>
          {current !== null && (
            <ThinkingTail
              from={current.thinkingFrom}
              thinking={current.thinking}
            />
          )}
          {current !== null && current.tools.length > 0 && (
            <ToolList tools={current.tools} />
          )}
          {titles.length > 0 && <DraftList titles={titles} />}
        </div>
      );
    };
  }
);
