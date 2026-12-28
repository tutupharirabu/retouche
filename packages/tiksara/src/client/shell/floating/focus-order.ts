const TABBABLE =
  "a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary, [tabindex]";
const UNREACHABLE = "[inert], [hidden]";

export function tabbablesIn(area: HTMLElement): HTMLElement[] {
  return [...area.querySelectorAll<HTMLElement>(TABBABLE)].filter(
    (element) => element.tabIndex >= 0 && element.closest(UNREACHABLE) === null
  );
}

/** What has the focus among the elements `node` lives with: the overlay's own when it is in a shadow root. */
export function focusedBeside(node: Node): Element | null {
  const root = node.getRootNode();
  return root instanceof ShadowRoot || root instanceof Document
    ? root.activeElement
    : null;
}

/** A popup is drawn at the end of the overlay: past its ends, Tab goes on from its trigger. */
export function tabPastEnds(
  event: KeyboardEvent,
  popup: HTMLElement,
  trigger: HTMLElement | null
): boolean {
  if (event.key !== "Tab" || !trigger) {
    return false;
  }
  const tabbables = tabbablesIn(popup);
  const end = event.shiftKey ? tabbables.at(0) : tabbables.at(-1);
  const focused = focusedBeside(popup);
  const isPast = end === undefined || end === focused || focused === popup;
  if (!isPast) {
    return false;
  }
  trigger.focus({ preventScroll: true });
  if (event.shiftKey) {
    event.preventDefault();
  }
  return true;
}
