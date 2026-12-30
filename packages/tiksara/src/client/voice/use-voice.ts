import { computed, type ComputedRef, type Ref, shallowRef } from "vue";
import { z } from "zod";

import {
  agentChoicesSchema,
  type CatalogAgent,
  VOICE_MAX_IMAGES,
  type VoiceAgent,
} from "../../protocol";
import { COMPONENT_NAMING } from "../picker/element/located-sites";
import type { DevRouteState, RefreshRoute } from "../route/use-dev-route";
import {
  type StoredPreference,
  useStoredPreference,
} from "../shell/stored-preference";
import { afterRender } from "../view/after-render";
import { useEdits } from "./edits/use-edits";
import { useFollow } from "./follow/use-follow";
import { useMicBlocker } from "./record/use-mic-blocker";
import { DEV_HOST } from "./session/dev-host";
import { unlessBlocked } from "./session/session-actions";
import {
  isLeftLongAgo,
  markSessionSeen,
  readStoredSession,
  storeSession,
} from "./session/sync/voice-storage";
import { VoiceController } from "./session/voice-controller";
import type { VoiceSettings } from "./session/voice-host";
import type { SyncState, VoiceState } from "./session/voice-store";
import { useListening } from "./use-listening";
import { useListeningActions, useWarmModel } from "./use-listening-actions";
import {
  HEARINGS,
  type Voice,
  type VoicePreferences,
  type VoiceProblem,
} from "./voice";

const DEFAULT_LANGUAGE = "en-US";

const NO_AGENTS: VoiceAgent[] = [];
const NO_CATALOG: CatalogAgent[] = [];

const VOICE_PREFERENCES: StoredPreference<VoicePreferences> = {
  fallback: {
    agent: null,
    agentSettings: {},
    hearing: "browser",
    images: VOICE_MAX_IMAGES,
    isLive: true,
    language:
      typeof navigator === "undefined" || navigator.language === ""
        ? DEFAULT_LANGUAGE
        : navigator.language,
    microphone: null,
    transcriber: null,
  },
  key: "tiksara-voice-preferences",
  kind: "local",
  schema: z.object({
    agent: z.string().nullable(),
    agentSettings: z.record(z.string(), agentChoicesSchema).default({}),
    hearing: z.enum(HEARINGS).default("browser"),
    images: z
      .number()
      .int()
      .min(0)
      .max(VOICE_MAX_IMAGES)
      .default(VOICE_MAX_IMAGES),
    isLive: z.boolean(),
    language: z.string().min(1),
    microphone: z.string().min(1).nullable().default(null),
    transcriber: z.string().nullable().default(null),
  }),
};

const ROUTE_PROBLEMS: Partial<Record<DevRouteState["kind"], VoiceProblem>> = {
  missing: "route-missing",
  outdated: "route-outdated",
  refused: "route-refused",
  unpaired: "route-unpaired",
};

const SYNC_PROBLEMS: Record<SyncState, VoiceProblem | null> = {
  saved: null,
  unloaded: "save-failed",
  unsaved: "save-failed",
};

// What fails a start for sure: the route before the listening, the listening before the microphone.
function blockerOf(
  route: DevRouteState,
  listening: VoiceProblem | null,
  mic: VoiceProblem | null
): VoiceProblem | null {
  return ROUTE_PROBLEMS[route.kind] ?? listening ?? mic;
}

function readyStatus(route: DevRouteState) {
  return route.kind === "ready" ? route.status : null;
}

function useVoicePreferences(
  route: Readonly<Ref<DevRouteState>>,
  isShown: Readonly<Ref<boolean>>
) {
  const stored = useStoredPreference(VOICE_PREFERENCES);
  const status = computed(() => readyStatus(route.value));
  const listening = useListening(() => ({
    isShown: isShown.value,
    stored: stored.value,
    transcribers: status.value?.transcribers ?? null,
  }));
  const agents = computed(() => status.value?.agents ?? null);
  const agent = computed(() => {
    const list = agents.value;
    return (
      list?.find(({ id }) => id === stored.value.agent) ??
      list?.find(({ state }) => state !== "signed-out") ??
      list?.[0] ??
      null
    );
  });
  return {
    agents,
    listeningBlocker: computed(() => listening.value.blocker),
    offer: computed(() => listening.value.offer),
    preferences: computed<VoicePreferences>(() => ({
      ...stored.value,
      ...listening.value.listening,
      agent: agent.value?.id ?? null,
    })),
    stored,
  };
}

function useControllerConfigured(
  controller: Readonly<Ref<VoiceController>>,
  settings: Readonly<Ref<VoiceSettings>>
): void {
  afterRender(
    () => {
      const { agents, components, preferences: p } = settings.value;
      return [
        p.agent,
        p.agentSettings,
        agents,
        components,
        controller.value,
        p.hearing,
        p.images,
        p.isLive,
        p.language,
        p.microphone,
        p.transcriber,
      ] as const;
    },
    () => {
      controller.value.configure(settings.value);
    }
  );
}

function useControllerLifecycle(
  controller: Readonly<Ref<VoiceController>>,
  settings: Readonly<Ref<VoiceSettings>>,
  route: Readonly<Ref<DevRouteState>>
): void {
  useControllerConfigured(controller, settings);
  afterRender(
    () => [controller.value, readyStatus(route.value)] as const,
    ([current, status]) => {
      if (status) {
        void current.restore();
      }
    }
  );
  afterRender(
    () => [controller.value] as const,
    ([current]) => {
      current.attach();
      return () => {
        current.dispose();
      };
    }
  );
}

const SEEN_BEAT_MS = 30_000;

function sessionFields({
  analysis,
  isSettling,
  recordStarts,
  session,
  shotUrls,
}: VoiceState) {
  return { analysis, isSettling, recordStarts, session, shotUrls };
}

function isLeftBehind(state: VoiceState): boolean {
  const stored = readStoredSession();
  return (
    state.capture.phase === "idle" &&
    state.analysis.kind !== "running" &&
    stored !== null &&
    stored.id === state.session?.id &&
    isLeftLongAgo(stored)
  );
}

function useNewSessionOnReturn(
  controller: Readonly<Ref<VoiceController>>,
  isShown: Readonly<Ref<boolean>>,
  startOver: () => void
): void {
  const markSeen = () => {
    const id = controller.value.read().session?.id;
    if (id !== undefined) {
      markSessionSeen(id);
    }
  };
  afterRender(
    () => [isShown.value] as const,
    ([shown]) => {
      if (!shown) {
        return;
      }
      if (isLeftBehind(controller.value.read())) {
        startOver();
      }
      markSeen();
      const timer = window.setInterval(markSeen, SEEN_BEAT_MS);
      return () => {
        window.clearInterval(timer);
      };
    }
  );
}

function useVoiceController(settings: Readonly<Ref<VoiceSettings>>) {
  const controller = shallowRef(new VoiceController(settings.value, DEV_HOST));
  const state = shallowRef(controller.value.read());
  const refresh = () => {
    state.value = controller.value.read();
  };
  afterRender(
    () => [controller.value] as const,
    ([current]) => {
      state.value = current.read();
      return current.subscribe(refresh);
    }
  );
  // Two sessions opened in a row can load out of order: only the last one asked for may show.
  let latestChoice = 0;
  const newSession = () => {
    latestChoice++;
    void controller.value.leave();
    controller.value = new VoiceController(settings.value, DEV_HOST);
    state.value = controller.value.read();
  };
  const openSession = async (id: string) => {
    const choice = ++latestChoice;
    const opened = {
      beatAt: Date.now(),
      elapsedMs: 0,
      id,
      isHandedOver: false,
      isRecording: false,
      unsent: null,
    };
    const next = new VoiceController(settings.value, DEV_HOST);
    const outcome = await next.show(opened);
    if (outcome !== "found" || choice !== latestChoice) {
      next.dispose();
      return outcome;
    }
    void controller.value.leave();
    storeSession(opened);
    controller.value = next;
    state.value = next.read();
    return outcome;
  };
  const sessionActions = { newSession, openSession } satisfies Pick<
    Voice["actions"],
    "newSession" | "openSession"
  >;
  return { controller, sessionActions, state };
}

function useRouteFollow(
  route: Readonly<Ref<DevRouteState>>,
  isShown: Readonly<Ref<boolean>>,
  session: () => VoiceState["session"]
) {
  const follow = computed(() => readyStatus(route.value)?.follow ?? null);
  const sessionId = computed(() => session()?.id ?? null);
  const isOffered = computed(() => isShown.value && follow.value !== null);
  const followed = useFollow(() => ({
    isOffered: isOffered.value,
    session: sessionId.value ?? "",
  }));
  const edits = useEdits(
    () => isOffered.value,
    () => sessionId.value
  );
  const setFast = (isFast: boolean) => {
    followed.value.setFast(isFast);
  };
  const fields = computed<Pick<Voice, "edits" | "follow" | "followed">>(() => ({
    edits: edits.value,
    follow: follow.value,
    followed: followed.value.followed,
  }));
  return { fields, setFast };
}

function routeFields(
  route: DevRouteState
): Pick<Voice, "catalog" | "isChecking" | "routeError"> {
  return {
    catalog: route.kind === "ready" ? route.status.catalog : NO_CATALOG,
    isChecking: route.kind === "checking",
    routeError: route.kind === "refused" ? route.message : null,
  };
}

function problemFields(
  blocker: VoiceProblem | null,
  state: VoiceState
): Pick<Voice, "isBlocked" | "problem"> {
  const { capture, sync } = state;
  return {
    isBlocked: blocker !== null,
    problem: blocker ?? capture.problem ?? SYNC_PROBLEMS[sync],
  };
}

interface VoiceOptions {
  components: readonly string[];
  isOffered: boolean;
  isShown: boolean;
  refreshRoute: RefreshRoute;
  route: DevRouteState;
}

function useVoiceSetup(options: () => VoiceOptions) {
  const route = computed(() => options().route);
  const isShown = computed(() => options().isShown);
  const { agents, listeningBlocker, offer, preferences, stored } =
    useVoicePreferences(route, isShown);
  const settings = computed<VoiceSettings>(() => ({
    agents: agents.value ?? NO_AGENTS,
    components: options().components,
    preferences: preferences.value,
  }));
  const { controller, sessionActions, state } = useVoiceController(settings);
  useNewSessionOnReturn(controller, isShown, sessionActions.newSession);
  const mic = useMicBlocker(() => isShown.value);
  useControllerLifecycle(controller, settings, route);
  const setPreferences = (next: Partial<VoicePreferences>) => {
    controller.value.setPreferences(next);
    stored.value = { ...stored.value, ...next };
  };
  const listening = useListeningActions(() => ({
    choose: setPreferences,
    refreshRoute: options().refreshRoute,
    transcribers: offer.value.transcribers,
  }));
  useWarmModel(
    () => isShown.value,
    () => preferences.value
  );
  const routeFollow = useRouteFollow(route, isShown, () => state.value.session);
  return {
    agents,
    controller,
    listening,
    listeningBlocker,
    mic,
    offer,
    preferences,
    route,
    routeFollow,
    sessionActions,
    setPreferences,
    state,
  };
}

export function useVoice(options: () => VoiceOptions): ComputedRef<Voice> {
  const setup = useVoiceSetup(options);
  return computed(() => {
    const { controller, listening, listeningBlocker, mic, route } = setup;
    const current = controller.value;
    const snapshot = setup.state.value;
    const listeningState = listening.value;
    const blocker = blockerOf(route.value, listeningBlocker.value, mic.value);
    return {
      ...setup.offer.value,
      actions: {
        ...current.actions,
        ...listeningState.actions,
        ...setup.sessionActions,
        ...unlessBlocked(current.actions, blocker),
        setFollowFast: setup.routeFollow.setFast,
        setPreferences: setup.setPreferences,
      },
      isOffered: options().isOffered,
      agents: setup.agents.value,
      ...sessionFields(snapshot),
      ...routeFields(setup.route.value),
      downloads: listeningState.downloads,
      feed: current.recorder.feed,
      ...setup.routeFollow.fields.value,
      naming: COMPONENT_NAMING,
      phase: snapshot.capture.phase,
      preferences: setup.preferences.value,
      ...problemFields(blocker, snapshot),
      run: current.run,
    };
  });
}
