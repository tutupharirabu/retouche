const ROW_STEPS = new Map([
  ["ArrowDown", 1],
  ["ArrowUp", -1],
]);

export function focusNeighbourRow(event: KeyboardEvent): void {
  const step = ROW_STEPS.get(event.key);
  const current = event.currentTarget;
  if (step === undefined || !(current instanceof HTMLElement)) {
    return;
  }
  const rows = [
    ...(current.closest(".dt-body")?.querySelectorAll<HTMLElement>(".dt-row") ??
      []),
  ];
  const neighbour = rows[rows.indexOf(current) + step];
  if (neighbour) {
    event.preventDefault();
    neighbour.focus();
  }
}
