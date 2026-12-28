import { shallowRef, useId } from "vue";

import { view } from "../../view/view";
import { ToolList } from "../view/run/run-activity";
import { Reason } from "../view/settings/agent/agent-settings";
import type { EditApproval, EditLog, EditTurn } from "./edit-log";
import type { EditRun, Edits } from "./use-edits";

export type LiveRun = Extract<EditRun, { kind: "live" }>;

export const STOP_EDITING_NAME = "Stop editing";

interface LiveTurn {
  run: LiveRun;
  turn: EditTurn;
}

/** The turn the edit agent works on now, when `isOn` claims its card. */
export function liveTurn(
  edits: Edits,
  isOn: (card: string | null) => boolean
): LiveTurn | null {
  const { run } = edits;
  if (run.kind !== "live" || run.log.turn === null) {
    return null;
  }
  const { turn } = run.log;
  return isOn(turn.card) ? { run, turn } : null;
}

/** The `.dt-copy` faces: both labels stack in one cell, so the busy one crossfades in without resizing the button. */
export const BusyFaces = view<{ busy: string; idle: string; isBusy: boolean }>(
  "BusyFaces",
  { busy: null, idle: null, isBusy: null },
  (props) => () => {
    const { busy, idle, isBusy } = props;
    return (
      <>
        <span aria-hidden={isBusy}>{idle}</span>
        <span aria-hidden={!isBusy}>{busy}</span>
      </>
    );
  }
);

export const StopButton = view<{ edits: Edits; run: LiveRun }>(
  "StopButton",
  { edits: null, run: null },
  (props) => () => {
    const { edits, run } = props;
    return (
      <button
        aria-busy={run.isStopping}
        class="dt-copy dt-voice-copy"
        onClick={() => {
          if (!run.isStopping) {
            edits.stop();
          }
        }}
        type="button"
      >
        <BusyFaces
          busy="Stopping…"
          idle={STOP_EDITING_NAME}
          isBusy={run.isStopping}
        />
      </button>
    );
  }
);

function turnStatus(log: EditLog, turn: EditTurn): string {
  if (log.approvals.length > 0) {
    return "Waiting for your OK";
  }
  return turn.isUndo ? `${log.agent} undoing it` : `${log.agent} applying it`;
}

const ApprovalAsk = view<{
  agent: string;
  approval: EditApproval;
  edits: Edits;
}>("ApprovalAsk", { agent: null, approval: null, edits: null }, (props) => {
  const titleId = useId();
  const isSent = shallowRef(false);
  const answer = async (optionId: string) => {
    if (isSent.value) {
      return;
    }
    isSent.value = true;
    isSent.value = await props.edits.answer(props.approval.id, optionId);
  };
  return () => {
    const { agent, approval } = props;
    return (
      <div aria-labelledby={titleId} class="dt-voice-edit-ask" role="group">
        {/* The agent waits for this answer, so it is said at once, wherever the focus is. */}
        <p id={titleId} role="alert">
          {agent} asks: {approval.title}
        </p>
        <div class="dt-voice-edit-options">
          {approval.options.map(({ id, kind, name }) => (
            <button
              aria-disabled={isSent.value}
              class="dt-copy dt-voice-copy"
              data-variant={kind === "allow_once" ? "primary" : undefined}
              key={id}
              onClick={() => {
                void answer(id);
              }}
              type="button"
            >
              {name}
            </button>
          ))}
        </div>
      </div>
    );
  };
});

/** The agent's edit on a card: its tools, what it asks you, and Stop, where you are. */
export const EditTurnView = view<{
  edits: Edits;
  run: LiveRun;
  turn: EditTurn;
}>("EditTurnView", { edits: null, run: null, turn: null }, (props) => () => {
  const { edits, run, turn } = props;
  const { log } = run;
  const status = turnStatus(log, turn);
  const isWaiting = log.approvals.length > 0;
  return (
    <div class="dt-voice-run dt-voice-edit">
      <p class="dt-voice-run-head">
        <span class="dt-voice-run-status" key={status}>
          <span class={isWaiting ? undefined : "dt-voice-shimmer"}>
            {status}
          </span>
        </span>
        <StopButton edits={edits} run={run} />
      </p>
      {turn.steps.tools.length > 0 && <ToolList tools={turn.steps.tools} />}
      {log.approvals.map((approval) => (
        <ApprovalAsk
          agent={log.agent}
          approval={approval}
          edits={edits}
          key={approval.id}
        />
      ))}
      {edits.refusal !== null && <Reason text={edits.refusal} />}
    </div>
  );
});

// Work on what was said before a card held it, or on a card no longer shown.
export const StrayEdit = view<{
  cards: readonly { id: string }[];
  edits: Edits;
}>("StrayEdit", { cards: null, edits: null }, (props) => () => {
  const stray = liveTurn(
    props.edits,
    (card) => !props.cards.some(({ id }) => id === card)
  );
  return stray ? (
    <li>
      <EditTurnView edits={props.edits} run={stray.run} turn={stray.turn} />
    </li>
  ) : null;
});
