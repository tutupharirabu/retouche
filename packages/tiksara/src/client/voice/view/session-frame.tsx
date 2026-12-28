import type { VNodeChild } from "vue";

import { attached } from "../../view/attached";
import { view } from "../../view/view";
import { warmCapture } from "../record/screens/snapdom-capture";
import type { RecorderPhase } from "../voice";
import { stickToBottom } from "./stick-to-bottom";

export const CONVERSATION_NAME = "Conversation";

const PHASE_NEWS: Record<RecorderPhase, string | null> = {
  idle: null,
  paused: "Recording paused",
  recording: "Recording",
  starting: "Starting the microphone",
};

interface SessionFrameProps {
  copy?: (() => VNodeChild) | undefined;
  news: string;
  phase: RecorderPhase;
  start?: (() => VNodeChild) | undefined;
}

/** A session under its copy button, or the screen that starts one. */
export const SessionFrame = view<SessionFrameProps>(
  "SessionFrame",
  { copy: null, news: null, phase: null, start: null },
  (props, { slots }) =>
    () => (
      <div class="dt-voice" {...attached(warmCapture)}>
        <p aria-live="polite" class="dt-sr-only">
          {PHASE_NEWS[props.phase] ?? props.news}
        </p>
        {props.start ? (
          props.start()
        ) : (
          <>
            {props.copy?.()}
            <div class="dt-voice-session" {...attached(stickToBottom)}>
              {slots.default?.()}
            </div>
          </>
        )}
      </div>
    )
);
