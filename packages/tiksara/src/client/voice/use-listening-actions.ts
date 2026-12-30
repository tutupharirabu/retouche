import { computed, shallowRef, type ComputedRef } from "vue";

import {
  ENDPOINTS,
  type ListedTranscriber,
  LOCAL_MODELS,
  type LocalModel,
  localModelSchema,
} from "../../protocol";
import {
  type VoiceModelLine,
  voiceModelLineSchema,
  type VoiceModelRequest,
  voiceTranscribersSchema,
} from "../../voice/transcription-wire";
import { callDevRoute, streamDevRoute } from "../route/dev-route";
import type { RefreshRoute } from "../route/use-dev-route";
import { afterRender } from "../view/after-render";
import { refusalOf, transcriberKeyActions } from "./transcriber-keys";
import type {
  ListeningActions,
  ModelDownload,
  VoicePreferences,
} from "./voice";

type Downloads = ReadonlyMap<LocalModel, ModelDownload>;

interface Listening {
  actions: ListeningActions;
  downloads: Downloads;
}

const CUT_SHORT = "The download stopped before the end: try again.";

async function followDownload(
  model: LocalModel,
  onProgress: (download: ModelDownload) => void
): Promise<VoiceModelLine> {
  let end: VoiceModelLine = { error: CUT_SHORT, kind: "failed" };
  const refusal = await refusalOf(
    streamDevRoute({
      body: { action: "download", model } satisfies VoiceModelRequest,
      endpoint: ENDPOINTS.voiceModel,
      onLine: (line) => {
        if (line.kind === "progress") {
          const { received, total } = line;
          onProgress({ kind: "downloading", received, total });
        } else {
          end = line;
        }
      },
      schema: voiceModelLineSchema,
    })
  );
  return refusal === null ? end : { error: refusal, kind: "failed" };
}

async function askModel(request: VoiceModelRequest): Promise<string | null> {
  return await refusalOf(
    callDevRoute({
      body: request,
      endpoint: ENDPOINTS.voiceModel,
      schema: voiceTranscribersSchema,
    })
  );
}

function downloadingOnServer(transcribers: readonly ListedTranscriber[]) {
  return transcribers
    .flatMap((each) =>
      each.source === "local" && each.state === "downloading" ? [each.id] : []
    )
    .join(" ");
}

function rejoinDownloads(
  listed: string,
  followed: ReadonlySet<LocalModel>,
  download: (model: LocalModel) => Promise<void>
): void {
  const away = listed.split(" ");
  for (const model of LOCAL_MODELS) {
    if (away.includes(model) && !followed.has(model)) {
      void download(model);
    }
  }
}

function useShownDownloads() {
  const downloads = shallowRef<Downloads>(new Map());
  const show = (model: LocalModel, download: ModelDownload | null) => {
    const next = new Map(downloads.value);
    if (download === null) {
      next.delete(model);
    } else {
      next.set(model, download);
    }
    downloads.value = next;
  };
  return { downloads, show };
}

function settledActions(
  show: (model: LocalModel, download: null) => void,
  refreshRoute: RefreshRoute
): Pick<ListeningActions, "cancelModel" | "deleteModel"> {
  return {
    cancelModel: async (model) => {
      await askModel({ action: "cancel", model });
    },
    deleteModel: async (model) => {
      const refusal = await askModel({ action: "delete", model });
      show(model, null);
      await refreshRoute();
      return refusal;
    },
  };
}

export function useListeningActions(
  options: () => {
    choose: (next: Partial<VoicePreferences>) => void;
    refreshRoute: RefreshRoute;
    transcribers: readonly ListedTranscriber[];
  }
): ComputedRef<Listening> {
  const { downloads, show } = useShownDownloads();
  const followed = new Set<LocalModel>();
  const refreshRoute: RefreshRoute = async () => {
    await options().refreshRoute();
  };
  const choose = (next: Partial<VoicePreferences>) => {
    options().choose(next);
  };
  const download = async (model: LocalModel) => {
    followed.add(model);
    show(model, { kind: "downloading", received: 0, total: 0 });
    const end = await followDownload(model, (progress) => {
      show(model, progress);
    });
    followed.delete(model);
    await refreshRoute();
    show(model, end.kind === "failed" ? end : null);
    if (end.kind === "done") {
      choose({ hearing: "transcriber", transcriber: model });
    }
  };
  const onServer = computed(() => downloadingOnServer(options().transcribers));
  afterRender(
    () => [onServer.value],
    ([listed]) => {
      rejoinDownloads(listed, followed, download);
    }
  );
  const actions: ListeningActions = {
    ...transcriberKeyActions({ choose, refreshRoute }),
    ...settledActions(show, refreshRoute),
    downloadModel: (model) => {
      void download(model);
    },
  };
  return computed(() => ({ actions, downloads: downloads.value }));
}

// Loading a model takes seconds, so the engine starts while Session is shown
// rather than when the first word is already waiting.
export function useWarmModel(
  isShown: () => boolean,
  preferences: () => Pick<VoicePreferences, "hearing" | "transcriber">
): void {
  const model = computed(() => {
    const current = preferences();
    const local = localModelSchema.safeParse(current.transcriber);
    if (!isShown() || current.hearing !== "transcriber" || !local.success) {
      return null;
    }
    return local.data;
  });
  afterRender(
    () => [model.value],
    ([warmModel]) => {
      if (warmModel !== null) {
        void askModel({ action: "warm", model: warmModel });
      }
    }
  );
}
