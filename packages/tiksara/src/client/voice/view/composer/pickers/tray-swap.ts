import { allFinish, animationsOf } from "../../../../motion/followers";

const HEIGHT = "--popup-height";

async function removeAfterExit(pane: HTMLElement): Promise<void> {
  await allFinish(animationsOf(pane));
  pane.remove();
}

async function forgetHeight(sheet: HTMLElement): Promise<void> {
  if (await allFinish(animationsOf(sheet))) {
    sheet.style.removeProperty(HEIGHT);
  }
}

function copyOf(pane: HTMLElement): HTMLElement | null {
  const copy = pane.cloneNode(true);
  if (!(copy instanceof HTMLElement)) {
    return null;
  }
  copy.dataset.previous = "";
  copy.inert = true;
  copy.setAttribute("aria-hidden", "true");
  copy.style.position = "absolute";
  copy.style.top = `${pane.offsetTop}px`;
  return copy;
}

/**
 * Call it with the tray on show, then what it returns once the next one is drawn: the last tray fades out
 * over the next, while the sheet glides to its height.
 */
export function leaveTray(sheet: HTMLElement, pane: HTMLElement): () => void {
  const before = sheet.offsetHeight;
  const leaving = copyOf(pane);
  const tray = pane.parentElement;
  return () => {
    const next = tray?.firstElementChild;
    if (!(leaving && tray && next instanceof HTMLElement)) {
      return;
    }
    sheet.style.removeProperty(HEIGHT);
    const after = sheet.offsetHeight;
    sheet.style.setProperty(HEIGHT, `${before}px`);
    next.dataset.startingStyle = "";
    tray.append(leaving);
    sheet.getBoundingClientRect();
    delete next.dataset.startingStyle;
    leaving.dataset.endingStyle = "";
    sheet.style.setProperty(HEIGHT, `${after}px`);
    void removeAfterExit(leaving);
    void forgetHeight(sheet);
  };
}
