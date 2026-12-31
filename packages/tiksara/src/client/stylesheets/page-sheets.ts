export type LayerPath = readonly string[];

export interface StyleRule {
  /** The media and container queries around the rule, outermost first. */
  conditions: readonly string[];
  /** The cascade layers around the rule, outermost first. */
  layer: LayerPath;
  selector: string;
  style: CSSStyleDeclaration;
}

interface RuleScope {
  conditions: readonly string[];
  layer: LayerPath;
  parent: string | null;
}

interface CachedIndex<Index> {
  index: Index;
  last: CSSRule | null;
  ruleCount: number;
}

// Tailwind escapes the & of a class such as `[&_svg]:size-4`.
const NESTING = /(?<!\\)&/g;

function readableRules(sheet: CSSStyleSheet): CSSRuleList | null {
  try {
    return sheet.cssRules;
  } catch {
    // The browser refuses the rules of a stylesheet from another origin.
    return null;
  }
}

function withImports(sheet: CSSStyleSheet): CSSStyleSheet[] {
  const imported: CSSStyleSheet[] = [];
  for (const rule of readableRules(sheet) ?? []) {
    if (rule instanceof CSSImportRule) {
      imported.push(...(rule.styleSheet ? withImports(rule.styleSheet) : []));
    } else if (!(rule instanceof CSSLayerStatementRule)) {
      // CSS only reads an @import written before every other rule.
      break;
    }
  }
  return [...imported, sheet];
}

function pageSheets(): CSSStyleSheet[] {
  // jsdom has no adopted stylesheets.
  const adopted =
    "adoptedStyleSheets" in document ? document.adoptedStyleSheets : [];
  return [...document.styleSheets, ...adopted].flatMap(withImports);
}

function nestedSelector(selector: string, parent: string | null): string {
  if (parent === null) {
    return selector;
  }
  const scope = parent.includes(",") ? `:is(${parent})` : parent;
  const nested = selector.replaceAll(NESTING, () => scope);
  return nested === selector ? `${scope} :is(${selector})` : nested;
}

function declarationsOf(rule: CSSRule): CSSStyleDeclaration | null {
  return "style" in rule && rule.style instanceof CSSStyleDeclaration
    ? rule.style
    : null;
}

const PAGE_SCOPE: RuleScope = {
  conditions: [],
  layer: [],
  parent: null,
};

let anonymousLayers = 0;

function layerNames(name: string): string[] {
  if (name === "") {
    anonymousLayers += 1;
    return [`(${anonymousLayers})`];
  }
  return name.split(".");
}

function scopeWithin(rule: CSSRule, scope: RuleScope): RuleScope {
  if (rule instanceof CSSStyleRule) {
    return {
      ...scope,
      parent: nestedSelector(rule.selectorText, scope.parent),
    };
  }
  if (rule instanceof CSSLayerBlockRule) {
    return { ...scope, layer: [...scope.layer, ...layerNames(rule.name)] };
  }
  if (rule instanceof CSSMediaRule) {
    return { ...scope, conditions: [...scope.conditions, rule.conditionText] };
  }
  if (rule instanceof CSSContainerRule) {
    // Named, so its width never reads as the viewport's.
    const condition = `@container ${rule.conditionText}`;
    return { ...scope, conditions: [...scope.conditions, condition] };
  }
  return scope;
}

function* styleRules(
  rules: CSSRuleList,
  layers: LayerPath[],
  outer: RuleScope = PAGE_SCOPE
): Generator<StyleRule> {
  for (const rule of rules) {
    const scope = scopeWithin(rule, outer);
    const { conditions, layer, parent: selector } = scope;
    if (rule instanceof CSSLayerBlockRule) {
      layers.push(layer);
    } else if (rule instanceof CSSLayerStatementRule) {
      const named = rule.nameList.map((name) => [
        ...outer.layer,
        ...layerNames(name),
      ]);
      layers.push(...named);
    }
    const style = declarationsOf(rule);
    if (selector !== null && style !== null) {
      yield { conditions, layer, selector, style };
    }
    if (rule instanceof CSSGroupingRule || rule instanceof CSSStyleRule) {
      yield* styleRules(rule.cssRules, layers, scope);
    }
  }
}

export function sheetIndexer<Index>(
  unreadable: Index,
  /** `layers` lists the sheet's cascade layers in order, once every rule has been read. */
  build: (rules: Iterable<StyleRule>, layers: readonly LayerPath[]) => Index
): () => Index[] {
  const known = new WeakMap<CSSStyleSheet, CachedIndex<Index>>();
  const indexOf = (sheet: CSSStyleSheet): Index => {
    const rules = readableRules(sheet);
    if (!rules) {
      return unreadable;
    }
    const ruleCount = rules.length;
    // replaceSync can swap every rule of a sheet for as many new ones.
    const last = rules.item(ruleCount - 1);
    const cached = known.get(sheet);
    if (cached?.ruleCount === ruleCount && cached.last === last) {
      return cached.index;
    }
    const layers: LayerPath[] = [];
    const index = build(styleRules(rules, layers), layers);
    known.set(sheet, { index, last, ruleCount });
    return index;
  };
  return () => pageSheets().map(indexOf);
}
