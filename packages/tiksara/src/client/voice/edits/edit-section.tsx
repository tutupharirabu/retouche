import type { ListedAgent } from "../../../protocol";
import { view } from "../../view/view";
import { useReviewCopy } from "../feedback/copy/use-review-copy";
import { InstallCommand } from "../view/settings/agent/agent-catalog";
import { NoAgentHelp, SignInReason } from "../view/settings/agent/agent-choice";
import {
  AgentSettingFields,
  Reason,
} from "../view/settings/agent/agent-settings";
import { SelectField } from "../view/settings/select/select-field";
import type { SelectOption } from "../view/settings/select/select-options";
import type { Voice } from "../voice";
import { canEdit, type EditAgent } from "./edit-agent";
import type { EditLog } from "./edit-log";
import { type LiveRun, BusyFaces, StopButton } from "./edit-turn";
import type { Edits } from "./use-edits";

const EDITOR_NAME = "Edited by";
export const START_EDITING_NAME = "Start editing";

const NEEDS_ADAPTER = "Needs its ACP adapter";

function editorOption(agent: ListedAgent): SelectOption {
  const option = { label: agent.name, value: agent.id };
  if (agent.kind !== "acp") {
    return { ...option, hint: () => NEEDS_ADAPTER };
  }
  return agent.state === "signed-out"
    ? { ...option, hint: () => "Not signed in" }
    : option;
}

const AdapterNeeded = view<{ agent: ListedAgent; voice: Voice }>(
  "AdapterNeeded",
  { agent: null, voice: null },
  (props) => {
    const copier = useReviewCopy(() => props.voice);
    return () => {
      const { agent, voice } = props;
      const entry = voice.catalog.find(({ id }) => id === agent.adapter);
      if (entry === undefined) {
        return (
          <p class="dt-voice-hint">
            {agent.name} can’t edit here: it has no ACP adapter. Pick another
            agent, or add one to <code>voice.agents</code> with{" "}
            <code>{`kind: "acp"`}</code>.
          </p>
        );
      }
      return (
        <div class="dt-voice-edit-adapter">
          <p class="dt-voice-hint">
            {agent.name} edits through its ACP adapter. Install it:
          </p>
          <InstallCommand copier={copier.value} entry={entry} />
        </div>
      );
    };
  }
);

// A new model or effort reaches the running agent on its next card.
function steersRun(edits: Edits, agent: ListedAgent): boolean {
  return edits.run.kind === "live" && edits.run.log.agent === agent.name;
}

const EditorExtras = view<{
  agent: ListedAgent;
  editAgent: EditAgent;
  voice: Voice;
}>(
  "EditorExtras",
  { agent: null, editAgent: null, voice: null },
  (props) => () => {
    const { agent, editAgent, voice } = props;
    const { edits } = voice;
    if (agent.kind !== "acp") {
      return <AdapterNeeded agent={agent} voice={voice} />;
    }
    if (agent.state === "signed-out") {
      return <SignInReason agent={agent} />;
    }
    return agent.hasSettings ? (
      <AgentSettingFields
        agent={agent}
        choices={editAgent.choices}
        onChoose={(choices) => {
          editAgent.setChoices(agent.id, choices);
          if (steersRun(edits, agent)) {
            edits.steer(choices);
          }
        }}
      />
    ) : null;
  }
);

/** Which agent edits the code, and how, kept apart from the agent that writes cards. */
export const EditorChoice = view<{ editAgent: EditAgent; voice: Voice }>(
  "EditorChoice",
  { editAgent: null, voice: null },
  (props) => () => {
    const { editAgent, voice } = props;
    const { agents, chosen } = editAgent;
    if (chosen === null) {
      return <NoAgentHelp />;
    }
    const { kind } = voice.edits.run;
    return (
      <>
        <SelectField
          about={() =>
            "Kept apart from the agent that writes cards, so each can use its own model."
          }
          isDisabled={kind === "live" || kind === "starting"}
          name={EDITOR_NAME}
          onPick={editAgent.choose}
          options={agents.map(editorOption)}
          value={chosen.id}
        />
        <EditorExtras agent={chosen} editAgent={editAgent} voice={voice} />
      </>
    );
  }
);

export const StartButton = view<{
  agent: ListedAgent;
  editAgent: EditAgent;
  edits: Edits;
}>(
  "StartButton",
  { agent: null, editAgent: null, edits: null },
  (props) => () => {
    const { agent, editAgent, edits } = props;
    const isStarting = edits.run.kind === "starting";
    return (
      <button
        aria-busy={isStarting}
        class="dt-copy dt-voice-copy"
        data-variant="primary"
        onClick={() => {
          if (!isStarting) {
            edits.start(agent.id, editAgent.choices);
          }
        }}
        type="button"
      >
        <BusyFaces
          busy="Starting…"
          idle={START_EDITING_NAME}
          isBusy={isStarting}
        />
      </button>
    );
  }
);

export function startableAgent(editAgent: EditAgent): ListedAgent | null {
  const { chosen } = editAgent;
  return chosen !== null && canEdit(chosen) ? chosen : null;
}

function liveText(log: EditLog, voice: Voice): string {
  if (log.approvals.length > 0) {
    return `${log.agent} waits for your OK`;
  }
  const { turn } = log;
  if (turn === null) {
    return `${log.agent} ready to edit`;
  }
  const card = voice.session?.feedback.find(({ id }) => id === turn.card);
  const verb = turn.isUndo ? "undoing" : "applying";
  return card === undefined
    ? `${log.agent} ${verb} what you said`
    : `${log.agent} ${verb} “${card.title}”`;
}

export const LiveLine = view<{ run: LiveRun; voice: Voice }>(
  "LiveLine",
  { run: null, voice: null },
  (props) => () => {
    const { run, voice } = props;
    const isAsking = run.log.approvals.length > 0;
    return (
      <div
        class="dt-voice-follow dt-voice-edit-live"
        data-state={isAsking ? "waiting" : "following"}
      >
        <span aria-hidden="true" class="dt-voice-follow-dot" />
        <span role="status">{liveText(run.log, voice)}</span>
        <StopButton edits={voice.edits} run={run} />
      </div>
    );
  }
);

// A stop you asked for needs no word; a rest or a failure does.
export const EditOutcome = view<{ edits: Edits }>(
  "EditOutcome",
  { edits: null },
  (props) => () => {
    const { refusal, run } = props.edits;
    if (refusal !== null) {
      // A live turn has its own view, on its card or in the list, and says the refusal there.
      const isTurnShown = run.kind === "live" && run.log.turn !== null;
      return isTurnShown ? null : <Reason text={refusal} />;
    }
    if (run.kind !== "idle" || run.ending === null) {
      return null;
    }
    const { end, reason } = run.ending;
    if (end === "failed") {
      return <Reason text={reason} />;
    }
    return end === "rested" ? (
      <p class="dt-voice-note">Edit mode stopped. {reason}</p>
    ) : null;
  }
);
