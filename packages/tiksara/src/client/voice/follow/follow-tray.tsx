import { computed, shallowRef, useId, type VNodeChild } from "vue";

import type { FollowSetup, ListedAgent } from "../../../protocol";
import { followCommand, shellFollowPrompt } from "../../../voice/follow-prompt";
import { glideIn } from "../../motion/height-glide";
import { Tooltip } from "../../shell/floating/tooltip";
import { BoltIcon, ChevronDownIcon } from "../../shell/icons";
import { view } from "../../view/view";
import { useEditAgent } from "../edits/edit-agent";
import {
  EditOutcome,
  EditorChoice,
  LiveLine,
  StartButton,
  startableAgent,
} from "../edits/edit-section";
import { CopyButton } from "../feedback/copy/copy-button";
import type { Copier } from "../feedback/copy/use-copier";
import { useReviewCopy } from "../feedback/copy/use-review-copy";
import { ChoiceName } from "../view/settings/choice";
import type { Voice } from "../voice";
import { FollowContext, useFollowContext } from "./follow-context";

const FOLLOW_GROUP_NAME = "Apply as you talk";
export const COPY_PROMPT_NAME = "Copy prompt";
export const FOLLOWING_NAME = "Agent following";
export const WAITING_NAME = "Waiting for your agent";
export const PREVIEW_NAME = "Preview";
export const PROMPT_PREVIEW_NAME = "Prompt";
export const FAST_NAME = "Fast";

const FAST_ABOUT =
  "Off, your agent gets each card once it is written. On, it gets what you say as soon as you say it.";
const FAST_TIP_GAP = 4;
const FAST_TIP_EDGE_MARGIN = 8;

interface PreviewTextProps {
  label: string;
  text: string;
}

export const PreviewText = view<PreviewTextProps>(
  "PreviewText",
  { label: null, text: null },
  (props) => {
    const id = useId();
    return () => {
      const { label, text } = props;
      return (
        <figure class="dt-voice-follow-text">
          <figcaption id={id}>{label}</figcaption>
          <pre aria-labelledby={id}>{text}</pre>
        </figure>
      );
    };
  }
);

interface PreviewToggleProps {
  isPreviewed: boolean;
  onToggle: () => void;
  previewId: string;
}

const PreviewToggle = view<PreviewToggleProps>(
  "PreviewToggle",
  { isPreviewed: null, onToggle: null, previewId: null },
  (props) => () => {
    const { isPreviewed, onToggle, previewId } = props;
    return (
      <button
        aria-controls={previewId}
        aria-expanded={isPreviewed}
        class="dt-voice-link dt-voice-fold-toggle"
        onClick={onToggle}
        type="button"
      >
        <span>{PREVIEW_NAME}</span>
        <ChevronDownIcon />
      </button>
    );
  }
);

function handingOut(copier: Copier, onCopied: () => void): Copier {
  return {
    ...copier,
    copy: async (request) => {
      const isCopied = await copier.copy(request);
      if (isCopied) {
        onCopied();
      }
      return isCopied;
    },
  };
}

const FastToggle = view<{ voice: Voice }>(
  "FastToggle",
  { voice: null },
  (props) => {
    const tipId = useId();
    return () => {
      const { isFast } = props.voice.followed;
      return (
        <Tooltip
          align="end"
          collisionPadding={FAST_TIP_EDGE_MARGIN}
          isKept
          popupClass="dt-tip dt-info-tip"
          popupId={tipId}
          side="bottom"
          sideOffset={FAST_TIP_GAP}
          tip={() => FAST_ABOUT}
          trigger={(triggerProps) => (
            <button
              {...triggerProps}
              aria-describedby={tipId}
              aria-pressed={isFast}
              class="dt-voice-follow-fast"
              onClick={() => {
                props.voice.actions.setFollowFast(!isFast);
              }}
              type="button"
            >
              <BoltIcon />
              <span>{FAST_NAME}</span>
            </button>
          )}
        />
      );
    };
  }
);

interface FollowProps {
  // Tiksara's own edit run, offered before the prompt for your own chat.
  lead?: (() => VNodeChild) | undefined;
  setup: FollowSetup;
  voice: Voice;
}

const FollowWaiting = view<Record<string, never>>(
  "FollowWaiting",
  {},
  () => () => (
    <p class="dt-voice-follow" data-state="waiting">
      <span aria-hidden="true" class="dt-voice-follow-dot" />
      {WAITING_NAME}
    </p>
  )
);

const FollowPreview = view<{
  context: string;
  previewId: string;
  prompt: string;
  setContext: (next: string) => void;
}>(
  "FollowPreview",
  { context: null, previewId: null, prompt: null, setContext: null },
  (props) => () => (
    <div class="dt-voice-follow-preview" id={props.previewId}>
      <FollowContext context={props.context} setContext={props.setContext} />
      <PreviewText label={PROMPT_PREVIEW_NAME} text={props.prompt} />
    </div>
  )
);

const FollowOfferRow = view<{
  copier: Copier;
  isPreviewed: boolean;
  lead: (() => VNodeChild) | undefined;
  onPreview: () => void;
  previewId: string;
  prompt: () => string;
}>(
  "FollowOfferRow",
  {
    copier: null,
    isPreviewed: null,
    lead: null,
    onPreview: null,
    previewId: null,
    prompt: null,
  },
  (props) => () => (
    <div class="dt-voice-follow-offer">
      {props.lead?.()}
      <CopyButton
        copier={props.copier}
        label={COPY_PROMPT_NAME}
        request={{
          format: props.prompt,
          items: [],
          key: "follow-prompt",
        }}
        variant={props.lead === undefined ? "primary" : undefined}
      />
      <PreviewToggle
        isPreviewed={props.isPreviewed}
        onToggle={props.onPreview}
        previewId={props.previewId}
      />
    </div>
  )
);

const FollowOffer = view<FollowProps>(
  "FollowOffer",
  { lead: null, setup: null, voice: null },
  (props) => {
    const previewId = useId();
    const isPreviewed = shallowRef(false);
    const isHandedOut = shallowRef(false);
    const ref = shallowRef<HTMLDivElement | null>(null);
    const context = useFollowContext();
    const reviewCopy = useReviewCopy(() => props.voice);
    const copier = computed<Copier>(() =>
      handingOut(reviewCopy.value, () => {
        isHandedOut.value = true;
      })
    );
    const prompt = computed(() =>
      shellFollowPrompt(followCommand(props.setup), context.value)
    );
    const togglePreview = () => {
      void glideIn(ref, () => {
        isPreviewed.value = !isPreviewed.value;
      });
    };
    return () => (
      <div class="dt-voice-follow" ref={ref}>
        <FollowOfferRow
          copier={copier.value}
          isPreviewed={isPreviewed.value}
          lead={props.lead}
          onPreview={togglePreview}
          previewId={previewId}
          prompt={() => prompt.value}
        />
        {isHandedOut.value && <FollowWaiting />}
        {isPreviewed.value && (
          <FollowPreview
            context={context.value}
            previewId={previewId}
            prompt={prompt.value}
            setContext={(next) => {
              context.value = next;
            }}
          />
        )}
      </div>
    );
  }
);

const FollowState = view<FollowProps>(
  "FollowState",
  { lead: null, setup: null, voice: null },
  (props) => () => {
    if (!props.voice.followed.isFollowing) {
      return (
        <FollowOffer
          lead={props.lead}
          setup={props.setup}
          voice={props.voice}
        />
      );
    }
    return (
      <p class="dt-voice-follow" data-state="following">
        <span aria-hidden="true" class="dt-voice-follow-dot" />
        {FOLLOWING_NAME}
      </p>
    );
  }
);

interface EditBodyProps {
  agents: ListedAgent[];
  setup: FollowSetup;
  voice: Voice;
}

const EditBody = view<EditBodyProps>(
  "EditBody",
  { agents: null, setup: null, voice: null },
  (props) => {
    const editAgent = useEditAgent(() => props.agents);
    return () => {
      const { setup, voice } = props;
      const { edits } = voice;
      const { run } = edits;
      const agent = startableAgent(editAgent.value);
      const lead = agent
        ? () => (
            <StartButton
              agent={agent}
              editAgent={editAgent.value}
              edits={edits}
            />
          )
        : undefined;
      return (
        <>
          <EditorChoice editAgent={editAgent.value} voice={voice} />
          {run.kind === "live" ? (
            <LiveLine run={run} voice={voice} />
          ) : (
            <FollowState lead={lead} setup={setup} voice={voice} />
          )}
          <EditOutcome edits={edits} />
        </>
      );
    };
  }
);

const FollowAbout = view<{ isEditing: boolean }>(
  "FollowAbout",
  { isEditing: null },
  (props) => () =>
    props.isEditing ? (
      <>
        Start editing runs your agent here, and it changes the code as you talk.
        To use your own chat instead, paste the prompt there.
      </>
    ) : (
      <>
        Paste the prompt once in your coding agent’s chat. It makes each change
        while you talk, session after session.
      </>
    )
);

export const FollowSection = view<{ setup: FollowSetup; voice: Voice }>(
  "FollowSection",
  { setup: null, voice: null },
  (props) => {
    const nameId = useId();
    const tipId = useId();
    return () => {
      const { setup, voice } = props;
      const { agents } = voice;
      // Until the route lists the agents, there is no editor to offer yet.
      const isEditing = voice.edits.run.kind !== "off" && agents !== null;
      return (
        <div
          aria-describedby={tipId}
          aria-labelledby={nameId}
          class="dt-voice-choice dt-voice-follow-section"
          role="group"
        >
          <span class="dt-voice-follow-head">
            <ChoiceName
              about={() => <FollowAbout isEditing={isEditing} />}
              labelId={nameId}
              name={FOLLOW_GROUP_NAME}
              tipId={tipId}
            />
            <FastToggle voice={voice} />
          </span>
          {isEditing ? (
            <EditBody agents={agents} setup={setup} voice={voice} />
          ) : (
            <FollowState setup={setup} voice={voice} />
          )}
        </div>
      );
    };
  }
);
