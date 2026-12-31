const USUAL_SIZE = 16;

let measured: number | null = null;

/** The browser's own font size in px, which `rem` and `em` stand for in a media query whatever the page sets. */
export function defaultFontSize(): number {
  if (measured === null) {
    const probe = document.createElement("div");
    probe.style.setProperty("font-size", "medium", "important");
    // Outside of <body>, where neither the page's layout nor the rescan sees it.
    document.documentElement.append(probe);
    const size = Number.parseFloat(getComputedStyle(probe).fontSize);
    probe.remove();
    measured = Number.isNaN(size) ? USUAL_SIZE : size;
  }
  return measured;
}
