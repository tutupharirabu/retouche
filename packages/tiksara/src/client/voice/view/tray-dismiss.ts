export interface Dismissable {
  close: () => void;
  isOpen: boolean;
}

export function closesOnEscape(
  tray: () => Dismissable
): (node: HTMLElement) => () => void {
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || !tray().isOpen) {
      return;
    }
    event.stopPropagation();
    event.preventDefault();
    tray().close();
  };
  return (node) => {
    node.addEventListener("keydown", onKeyDown);
    return () => {
      node.removeEventListener("keydown", onKeyDown);
    };
  };
}
