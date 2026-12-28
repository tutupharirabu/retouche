import { fireEvent, screen, within } from "./dom";

export async function openOptions(name: string): Promise<HTMLElement> {
  const trigger = screen.getByRole("combobox", { name });
  trigger.focus();
  await fireEvent.click(trigger);
  return screen.getByRole("listbox");
}

export async function pickOption(name: string, label: string): Promise<void> {
  const list = await openOptions(name);
  await fireEvent.click(within(list).getByRole("option", { name: label }));
}

export async function optionLabels(name: string): Promise<string[]> {
  const list = await openOptions(name);
  return within(list)
    .getAllByRole("option")
    .map((option) => option.textContent);
}

export function pickedLabel(name: string): string {
  return screen.getByRole("combobox", { name }).textContent;
}
