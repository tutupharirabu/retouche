import { parseClassToken } from "../../rules/class-token";
import {
  type ClassRule,
  type ClassRules,
  IMPORTANT_RANK,
  TOKEN_GROUPS,
  type TokenGroup,
} from "../../rules/elements/class-rule";
import { specificityOf } from "../../rules/elements/specificity";
import { subjectClasses, unescapeClass } from "../../rules/selector-classes";
import { isCustomProperty, propertyGroupsOf } from "../../rules/style-groups";
import { defaultFontSize } from "./default-font-size";
import { layerOrder } from "./layer-order";
import { type LayerPath, sheetIndexer, type StyleRule } from "./page-sheets";
import { yieldedVariable } from "./sheet-groups";
import { withoutStates } from "./state-rules";

interface IndexedRule {
  className: string;
  isImportant: boolean;
  layer: LayerPath;
  rule: Omit<ClassRule, "rank">;
  specificity: number;
}

interface IndexedSheet {
  layers: readonly LayerPath[];
  rules: IndexedRule[];
}

interface Snapshot {
  rules: ClassRules;
  sheets: IndexedSheet[];
}

type Readings = Pick<ClassRule, "declared" | "hasSize" | "writes" | "yields">;
type Conditions = Pick<ClassRule, "maxWidth" | "minWidth" | "states">;

const TEXT_PROPERTIES = ["font", "font-size", ...TOKEN_GROUPS];
const FONT_GROUPS = propertyGroupsOf("font");
const WIDTH =
  /^\((?:(?<bound>min|max)-width:|width\s*(?<compare>>=|<=|<))\s*(?<size>[\d.]+)(?<unit>px|rem|em)\)$/;
const CLASS = /\.(?:\\(?:[\da-f]{1,6}\s?|.)|[^\s.#:[\]()>+~,*\\])+/gis;
// Widths are exclusive above, and no viewport falls between a width and this much more.
const INCLUSIVE = 0.01;

function readDeclarations(style: CSSStyleDeclaration): Readings {
  const names = new Set(TEXT_PROPERTIES);
  for (let index = 0; index < style.length; index += 1) {
    const name = style.item(index);
    if (isCustomProperty(name)) {
      names.add(name);
    }
  }
  const declared = new Map<string, string>();
  for (const name of names) {
    const value = style.getPropertyValue(name).trim();
    if (value !== "") {
      declared.set(name, value);
    }
  }
  const hasFont = declared.has("font");
  const yields = new Map<TokenGroup, string>();
  for (const group of TOKEN_GROUPS) {
    const variable = yieldedVariable(declared.get(group) ?? "");
    if (variable !== null) {
      yields.set(group, variable);
    }
  }
  return {
    declared,
    hasSize: hasFont || declared.has("font-size"),
    writes: TOKEN_GROUPS.filter(
      (group) => declared.has(group) || (hasFont && FONT_GROUPS.includes(group))
    ),
    yields,
  };
}

function readConditions(conditions: readonly string[]): Conditions {
  let maxWidth = Number.POSITIVE_INFINITY;
  let minWidth = 0;
  const states: string[] = [];
  const parts = conditions.flatMap((condition) =>
    condition.includes(",") ? [condition] : condition.split(" and ")
  );
  for (const part of parts) {
    const { bound, compare, size, unit } = WIDTH.exec(part)?.groups ?? {};
    const width = Number(size) * (unit === "px" ? 1 : defaultFontSize());
    if (size === undefined) {
      states.push(part);
    } else if (bound === "min" || compare === ">=") {
      minWidth = Math.max(minWidth, width);
    } else {
      maxWidth = Math.min(
        maxWidth,
        compare === "<" ? width : width + INCLUSIVE
      );
    }
  }
  return { maxWidth, minWidth, states };
}

/** The selector with the class itself as `&`, such as `&:hover`. */
function aroundClass(selector: string, className: string): string {
  return selector.replaceAll(CLASS, (found) =>
    unescapeClass(found.slice(1)) === className ? "&" : found
  );
}

function readSelector(
  selector: string,
  className: string
): Pick<ClassRule, "needs" | "states"> {
  const around = aroundClass(selector, className);
  if (around === "&") {
    return { needs: null, states: [] };
  }
  // A variant such as `dark:` names what it waits for, so it counts even where that does not hold yet.
  if (parseClassToken(className).variants.length > 0) {
    return { needs: null, states: [around] };
  }
  const settled = withoutStates(selector);
  return {
    needs: aroundClass(settled, className) === "&" ? null : settled,
    states: settled === selector ? [] : [around],
  };
}

function indexRule({
  conditions,
  layer,
  selector,
  style,
}: StyleRule): IndexedRule[] {
  const classNames = new Set(subjectClasses(selector));
  if (classNames.size === 0) {
    return [];
  }
  const readings = readDeclarations(style);
  if (readings.declared.size === 0) {
    return [];
  }
  const { states, ...widths } = readConditions(conditions);
  const isImportant = TOKEN_GROUPS.some(
    (group) => style.getPropertyPriority(group) === "important"
  );
  return [...classNames].map((className) => {
    const read = readSelector(selector, className);
    return {
      className,
      isImportant,
      layer,
      rule: {
        ...readings,
        ...widths,
        needs: read.needs,
        states: [...states, ...read.states],
      },
      specificity: specificityOf(selector, className),
    };
  });
}

const readSheets = sheetIndexer<IndexedSheet>(
  { layers: [], rules: [] },
  (rules, layers) => ({ layers, rules: [...rules].flatMap(indexRule) })
);

let current: Snapshot = { rules: new Map(), sheets: [] };

function mergeSheets(sheets: IndexedSheet[]): ClassRules {
  const indexed = sheets.flatMap((sheet) => sheet.rules);
  const variables = new Set(
    indexed.flatMap(({ rule }) => [...rule.yields.values()])
  );
  const compareLayers = layerOrder(sheets.flatMap(({ layers }) => layers));
  const cascade = indexed
    .filter(
      ({ rule: { declared, hasSize, writes } }) =>
        hasSize ||
        writes.length > 0 ||
        [...declared.keys()].some((name) => variables.has(name))
    )
    .toSorted((a, b) => {
      const order = compareLayers(a.layer, b.layer);
      return order === 0 ? a.specificity - b.specificity : order;
    });
  const rules = new Map<string, ClassRule[]>();
  for (const [index, { className, isImportant, rule }] of cascade.entries()) {
    const rank = isImportant ? index + IMPORTANT_RANK : index;
    const known = rules.get(className) ?? [];
    known.push({ ...rule, rank });
    rules.set(className, known);
  }
  return rules;
}

export function readClassRules(): ClassRules {
  const sheets = readSheets();
  const isUnchanged =
    sheets.length === current.sheets.length &&
    sheets.every((sheet, index) => sheet === current.sheets[index]);
  if (!isUnchanged) {
    current = { rules: mergeSheets(sheets), sheets };
  }
  return current.rules;
}
