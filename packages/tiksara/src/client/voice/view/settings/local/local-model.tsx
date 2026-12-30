import type { VNodeChild } from "vue";

import type { ListedTranscriber } from "../../../../../protocol";
import { TrashIcon } from "../../../../shell/icons";
import { view } from "../../../../view/view";
import type { ModelDownload, Voice } from "../../../voice";
import { ArmedButton } from "../choice";
import type { SelectOption } from "../select/select-options";

type ListedLocal = Extract<ListedTranscriber, { source: "local" }>;

export const CONFIRM_DELETE_NAME = "Confirm delete";
export const CANCEL_DOWNLOAD_NAME = "Cancel";

// A no-break space keeps the number on the same line as its unit.
function sizeOf(bytes: number): string {
  return bytes < 1e9
    ? `${Math.round(bytes / 1e6)}\u00A0MB`
    : `${(bytes / 1e9).toFixed(1)}\u00A0GB`;
}

interface DownloadProgressProps {
  received: number;
  total: number;
}

const DownloadProgress = view<DownloadProgressProps>(
  "DownloadProgress",
  { received: null, total: null },
  (props) => () => {
    if (props.total === 0) {
      return <>Starting the download…</>;
    }
    const percent = Math.round((props.received / props.total) * 100);
    return (
      <>
        Downloading · {sizeOf(props.received)} of {sizeOf(props.total)}
        <span
          aria-label="Downloaded"
          aria-valuemax={100}
          aria-valuemin={0}
          aria-valuenow={percent}
          class="dt-voice-progress"
          role="progressbar"
        >
          <span style={{ width: `${percent}%` }} />
        </span>
      </>
    );
  }
);

function downloadHint(download: ModelDownload | undefined): VNodeChild {
  if (download === undefined) {
    return <DownloadProgress received={0} total={0} />;
  }
  return download.kind === "failed" ? (
    download.error
  ) : (
    <DownloadProgress received={download.received} total={download.total} />
  );
}

function isDownloading(
  model: ListedLocal,
  download: ModelDownload | undefined
): boolean {
  return download === undefined
    ? model.state === "downloading"
    : download.kind === "downloading";
}

function localModelsOf(voice: Voice): ListedLocal[] {
  return voice.transcribers.filter(
    (each): each is ListedLocal => each.source === "local"
  );
}

// A model not downloaded yet, which picking downloads before it listens.
export function missingModel(
  voice: Voice,
  id: string
): ListedLocal | undefined {
  return localModelsOf(voice).find(
    (model) => model.id === id && model.state !== "ready"
  );
}

function localHint(model: ListedLocal, isBusy: boolean): string {
  if (model.state === "ready") {
    return model.model;
  }
  const step = isBusy ? "Downloading" : `${sizeOf(model.download)} download`;
  return `${model.model} · ${step}`;
}

interface DeleteModelProps {
  model: ListedLocal;
  onReason: (reason: string | null) => void;
  voice: Voice;
}

const DeleteModel = view<DeleteModelProps>(
  "DeleteModel",
  { model: null, onReason: null, voice: null },
  (props) => () => (
    <ArmedButton
      class="dt-voice-model-action dt-voice-model-delete"
      confirmName={CONFIRM_DELETE_NAME}
      label={`Delete ${props.model.name}`}
      onConfirm={() => {
        void (async () => {
          props.onReason(await props.voice.actions.deleteModel(props.model.id));
        })();
      }}
    >
      <TrashIcon />
    </ArmedButton>
  )
);

export function localOption(
  model: ListedLocal,
  voice: Voice,
  onReason: (reason: string | null) => void
): SelectOption {
  const isBusy = isDownloading(model, voice.downloads.get(model.id));
  const option: SelectOption = {
    hint: () => localHint(model, isBusy),
    isDisabled: isBusy,
    label: model.name,
    value: model.id,
  };
  return model.state === "ready"
    ? {
        ...option,
        action: () => (
          <DeleteModel model={model} onReason={onReason} voice={voice} />
        ),
      }
    : option;
}

export function localModelsAbout(voice: Voice): (() => VNodeChild) | null {
  const [first] = localModelsOf(voice);
  if (first === undefined) {
    return null;
  }
  return () => (
    <>
      Local models keep the audio on this computer. Each downloads once to{" "}
      <code>{first.folder}</code>, for every project.
    </>
  );
}

interface DownloadLineProps {
  model: ListedLocal;
  voice: Voice;
}

const DownloadLine = view<DownloadLineProps>(
  "DownloadLine",
  { model: null, voice: null },
  (props) => () => {
    const { actions, downloads } = props.voice;
    const { model } = props;
    const download = downloads.get(model.id);
    const isBusy = isDownloading(model, download);
    return (
      <div aria-label={model.name} class="dt-voice-download" role="group">
        <span class="dt-voice-download-text">
          <span>{model.name}</span>
          <span class="dt-voice-hint">{downloadHint(download)}</span>
        </span>
        {isBusy ? (
          <button
            class="dt-voice-model-action"
            onClick={() => {
              void actions.cancelModel(model.id);
            }}
            type="button"
          >
            {CANCEL_DOWNLOAD_NAME}
          </button>
        ) : (
          <button
            class="dt-voice-model-action"
            data-download
            onClick={() => {
              actions.downloadModel(model.id);
            }}
            type="button"
          >
            Download {sizeOf(model.download)}
          </button>
        )}
      </div>
    );
  }
);

// Every download underway or failed, whichever way to listen is chosen: the chosen one only changes once a model is ready.
export const ModelDownloads = view<{ voice: Voice }>(
  "ModelDownloads",
  { voice: null },
  (props) => () => {
    const { downloads } = props.voice;
    return localModelsOf(props.voice)
      .filter(
        (model) => downloads.has(model.id) || model.state === "downloading"
      )
      .map((model) => (
        <DownloadLine key={model.id} model={model} voice={props.voice} />
      ));
  }
);
