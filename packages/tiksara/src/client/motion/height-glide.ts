import { type Ref, nextTick } from "vue";

import { allFinish, animationsOf } from "./followers";

export async function glideHeight(
  element: HTMLElement,
  before: number
): Promise<void> {
  element.style.height = "";
  const after = element.getBoundingClientRect().height;
  if (after === before) {
    return;
  }
  element.style.height = `${before}px`;
  element.style.clipPath = "inset(-16px -16px 0 -16px)";
  element.getBoundingClientRect();
  element.style.height = `${after}px`;
  if (await allFinish(animationsOf(element))) {
    element.style.height = "";
    element.style.clipPath = "";
  }
}

export async function glideIn(
  ref: Readonly<Ref<HTMLElement | null>>,
  change: () => void
): Promise<void> {
  const box = ref.value;
  const before = box?.getBoundingClientRect().height ?? 0;
  change();
  await nextTick();
  if (box) {
    await glideHeight(box, before);
  }
}
