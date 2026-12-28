import { WIDGET_MARKER } from "../../shell/widget-events";

const RESCAN_MS = 1000;
const COMMIT_SETTLE_MS = 80;
const OVERLAY_SELECTOR = `[${WIDGET_MARKER}]`;

const listeners = new Set<() => void>();
let stopWatching: (() => void) | null = null;

function notify(): void {
  for (const listener of listeners) {
    listener();
  }
}

function isOverlayNode(node: Node): boolean {
  if (node instanceof ShadowRoot) {
    return node.host.hasAttribute(WIDGET_MARKER);
  }
  return (
    node instanceof Element &&
    (node.hasAttribute(WIDGET_MARKER) ||
      node.closest(OVERLAY_SELECTOR) !== null)
  );
}

function watchCommits(): () => void {
  let settleTimer = 0;
  const schedule = () => {
    window.clearTimeout(settleTimer);
    settleTimer = window.setTimeout(notify, COMMIT_SETTLE_MS);
  };
  const observer = new MutationObserver((records) => {
    if (records.some(({ target }) => !isOverlayNode(target))) {
      schedule();
    }
  });
  observer.observe(document.body, {
    attributeFilter: ["class", "style"],
    attributes: true,
    childList: true,
    subtree: true,
  });
  const interval = window.setInterval(notify, RESCAN_MS);
  return () => {
    observer.disconnect();
    window.clearInterval(interval);
    window.clearTimeout(settleTimer);
  };
}

export function onPageCommits(onCommit: () => void): () => void {
  listeners.add(onCommit);
  stopWatching ??= watchCommits();
  return () => {
    listeners.delete(onCommit);
    if (listeners.size === 0) {
      stopWatching?.();
      stopWatching = null;
    }
  };
}
