import { isCustomProperty } from "../../rules/style-groups";
import { sheetIndexer } from "./page-sheets";

interface IndexedSheet {
  movesRem: boolean;
  /** The values each custom property is given. A null one holds only under a condition. */
  values: Map<string, Set<string | null>>;
}

type IsSettled = (declared: ReadonlyMap<string, string>) => boolean;

const VIEWPORT_UNIT =
  /\d(?:[sld]?v(?:w|h|i|b|min|max)|cq(?:w|h|i|b|min|max))\b/i;
const REM = /\drem\b/i;
const REFERENCE = /var\(\s*(?<name>--[\w-]+)/g;
const ROOT = /(?:^|[\s,])(?::root|html)(?![\w-])/;

function addValue(
  into: IndexedSheet["values"],
  name: string,
  value: string | null
): void {
  const known = into.get(name) ?? new Set();
  into.set(name, known.add(value));
}

const readSheets = sheetIndexer<IndexedSheet>(
  { movesRem: false, values: new Map() },
  (rules) => {
    const indexed: IndexedSheet = { movesRem: false, values: new Map() };
    for (const { conditions, selector, style } of rules) {
      const isConditional = conditions.length > 0;
      const rootSize = ROOT.test(selector)
        ? style.getPropertyValue("font-size")
        : "";
      if (rootSize !== "" && (isConditional || VIEWPORT_UNIT.test(rootSize))) {
        indexed.movesRem = true;
      }
      for (let index = 0; index < style.length; index += 1) {
        const name = style.item(index);
        if (isCustomProperty(name)) {
          const value = style.getPropertyValue(name).trim();
          addValue(indexed.values, name, isConditional ? null : value);
        }
      }
    }
    return indexed;
  }
);

/** Tells whether declarations give the same values at every viewport width and theme, so they can be read at the current one. */
export function readSettledValues(): IsSettled {
  const sheets = readSheets();
  const movesRem = sheets.some((sheet) => sheet.movesRem);
  const isSettled = (
    value: string,
    declared: ReadonlyMap<string, string>,
    within: readonly string[]
  ): boolean => {
    if (VIEWPORT_UNIT.test(value) || (movesRem && REM.test(value))) {
      return false;
    }
    const names = [...value.matchAll(REFERENCE)].flatMap(
      ({ groups }) => groups?.name ?? []
    );
    return names.every((name) => {
      // Its own value is among the ones checked.
      if (declared.has(name)) {
        return true;
      }
      const given = sheets.flatMap((sheet) => [
        ...(sheet.values.get(name) ?? []),
      ]);
      const [only, ...others] = new Set(given);
      return (
        only === undefined ||
        (only !== null &&
          others.length === 0 &&
          !within.includes(name) &&
          isSettled(only, declared, [...within, name]))
      );
    });
  };
  return (declared) =>
    [...declared.values()].every((value) => isSettled(value, declared, []));
}
