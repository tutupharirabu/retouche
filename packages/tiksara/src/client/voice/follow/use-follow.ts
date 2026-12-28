import { computed, shallowRef, type ComputedRef, type ShallowRef } from "vue";

import { ENDPOINTS } from "../../../protocol";
import {
  type FollowMode,
  followModeSchema,
  voiceFollowSchema,
} from "../../../voice/follow-cards";
import { callDevRoute } from "../../route/dev-route";
import { afterRender } from "../../view/after-render";
import type { FollowView } from "../voice";

const POLL_EVERY_MS = 2000;

interface FollowAnswer extends FollowView {
  session: string;
}

interface Follow {
  followed: FollowView;
  setFast: (isFast: boolean) => void;
}

export const UNFOLLOWED: FollowView = {
  cards: {},
  isFast: false,
  isFollowing: false,
};

interface PolledFollow {
  answer: ShallowRef<FollowAnswer | null>;
  setAnswer: (next: FollowAnswer | null) => void;
}

function usePolledFollow(
  isOffered: () => boolean,
  session: () => string
): PolledFollow {
  const answer = shallowRef<FollowAnswer | null>(null);
  const setAnswer = (next: FollowAnswer | null) => {
    answer.value = next;
  };
  afterRender(
    () => [isOffered(), session()],
    ([offered, current]) => {
      if (!offered) {
        return;
      }
      const aborter = new AbortController();
      const poll = async () => {
        const follow = await callDevRoute({
          endpoint: ENDPOINTS.voiceFollow,
          schema: voiceFollowSchema,
          search: new URLSearchParams(
            current === "" ? {} : { session: current }
          ),
          signal: aborter.signal,
        }).catch(() => null);
        if (follow === null || aborter.signal.aborted) {
          return;
        }
        setAnswer({ ...follow, session: current });
      };
      void poll();
      const timer = window.setInterval(() => {
        void poll();
      }, POLL_EVERY_MS);
      return () => {
        aborter.abort();
        window.clearInterval(timer);
      };
    }
  );
  return { answer, setAnswer };
}

// The mode the server kept, or null when it kept none.
async function saveFollowMode(mode: FollowMode): Promise<FollowMode | null> {
  try {
    return await callDevRoute({
      body: mode,
      endpoint: ENDPOINTS.voiceFollow,
      schema: followModeSchema,
    });
  } catch {
    return null;
  }
}

export function useFollow(
  options: () => {
    isOffered: boolean;
    session: string;
  }
): ComputedRef<Follow> {
  const { answer, setAnswer } = usePolledFollow(
    () => options().isOffered,
    () => options().session
  );
  // What a press asked for stands until the server answers it, over any poll read meanwhile.
  const askedFast = shallowRef<boolean | null>(null);
  const setFast = (asked: boolean) => {
    const save = async () => {
      askedFast.value = asked;
      const saved = await saveFollowMode({ isFast: asked });
      if (saved !== null) {
        const current = answer.value;
        if (current !== null) {
          setAnswer({ ...current, ...saved });
        }
      }
      if (askedFast.value === asked) {
        askedFast.value = null;
      }
    };
    void save();
  };
  return computed<Follow>(() => {
    const { isOffered, session } = options();
    const current = answer.value;
    if (!isOffered || current === null) {
      return { followed: UNFOLLOWED, setFast };
    }
    const { isFollowing } = current;
    const isFast = askedFast.value ?? current.isFast;
    const cards = current.session === session ? current.cards : {};
    return { followed: { cards, isFast, isFollowing }, setFast };
  });
}
