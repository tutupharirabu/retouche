import type { Elsewhere, PropertyChange, WidthRange } from "../class-diff";
import {
  classTokens,
  parseClassToken,
  splitValueModifier,
} from "../class-token";
import {
  type CompiledConfig,
  isAllowed,
  type Override,
  type SheetGroups,
  styleGroups,
} from "../find-overrides";
import { type CallProps, inlineStyleFindings } from "../props/prop-readings";
import { styleSchema } from "../props/style-object";
import { cssProperty, isCustomProperty } from "../style-groups";
import {
  type ClassRule,
  type ClassRules,
  IMPORTANT_RANK,
  TOKEN_GROUPS,
  type TokenGroup,
} from "./class-rule";

export interface TokenOverrides {
  changes: PropertyChange[];
  overrides: Override[];
}

interface WrittenElement {
  className: string;
  matches: (selector: string) => boolean;
  props: CallProps;
  tag: string;
  viewport: number;
}

/** A class or an inline style the element is written with. */
interface Source extends Pick<Override, "label" | "target"> {
  utility: string | null;
}

interface Declaration {
  /** Whether its class is the element's text token, rather than something put on top. */
  isToken: boolean;
  rule: ClassRule;
  source: Source;
}

interface Context {
  isLive: boolean;
  states: readonly string[];
  widths: WidthRange;
}

interface Replacement {
  context: Context;
  declarations: Declaration[];
  group: TokenGroup;
  removed: Source;
  setters: Source[];
  winner: Source;
}

const NOTHING_FOUND: TokenOverrides = { changes: [], overrides: [] };
const IMPORTANT = /\s*!important\s*$/i;

function classSource(token: string, base?: string): Source {
  return {
    label: token,
    target: { kind: "class", token, ...(base !== undefined && { base }) },
    utility: parseClassToken(token).utility,
  };
}

function carries({ isToken, rule }: Declaration, group: TokenGroup): boolean {
  return isToken && rule.writes.includes(group);
}

/** The class `text-lg/7` varies, when the page has it to compare with. */
function variedClass(token: string, rules: ClassRules): string | null {
  const { modifier } = splitValueModifier(parseClassToken(token).utility);
  if (modifier === null) {
    return null;
  }
  const end = token.lastIndexOf(`/${modifier}`);
  const base = token.slice(0, end) + token.slice(end + modifier.length + 1);
  const isToken = rules
    .get(base)
    ?.some(({ hasSize, writes }) => hasSize && writes.includes("line-height"));
  return isToken === true ? base : null;
}

/** Reads `text-lg/7` as `text-lg` with a line height put on top. */
function variedDeclarations(
  token: string,
  base: string,
  rules: ClassRules
): Declaration[] {
  const varied = rules.get(base)?.find(({ hasSize }) => hasSize);
  return (rules.get(token) ?? []).flatMap((rule): Declaration[] => {
    const { maxWidth, minWidth, needs, rank, states } = rule;
    const place = { maxWidth, minWidth, needs, states };
    return varied === undefined
      ? []
      : [
          {
            isToken: true,
            rule: { ...varied, ...place, rank: rank - 0.5 },
            source: classSource(base),
          },
          {
            isToken: false,
            rule: { ...rule, writes: ["line-height"], yields: new Map() },
            source: classSource(token, base),
          },
        ];
  });
}

function classDeclarations(
  { className, matches }: WrittenElement,
  rules: ClassRules
): Declaration[] {
  return [...new Set(classTokens(className))].flatMap((token) => {
    const base = variedClass(token, rules);
    if (base !== null) {
      return variedDeclarations(token, base, rules);
    }
    const applied = (rules.get(token) ?? []).filter(
      ({ needs }) => needs === null || matches(needs)
    );
    const isToken = applied.some(({ hasSize }) => hasSize);
    const source = classSource(token);
    return applied.map((rule) => ({ isToken, rule, source }));
  });
}

function styleDeclarations(
  props: CallProps,
  groups: SheetGroups
): Declaration[] {
  const values = styleSchema.safeParse(props.style).data ?? {};
  const found = inlineStyleFindings(props, (property) =>
    styleGroups(property, groups)
  );
  return found.flatMap(({ groups: styled, label, target }) => {
    const writes = TOKEN_GROUPS.filter((group) => styled.includes(group));
    if (target.kind !== "style" || writes.length === 0) {
      return [];
    }
    const { property } = target;
    const name = isCustomProperty(property) ? property : cssProperty(property);
    const value = String(values[property]).replace(IMPORTANT, "");
    const rule: ClassRule = {
      declared: new Map([[name, value]]),
      hasSize: false,
      maxWidth: Number.POSITIVE_INFINITY,
      minWidth: 0,
      needs: null,
      rank: IMPORTANT_RANK - 1,
      states: [],
      writes,
      yields: new Map(),
    };
    return [{ isToken: false, rule, source: { label, target, utility: null } }];
  });
}

/** Every state and width at which another set of rules may apply. */
function contextsOf(declarations: Declaration[], viewport: number): Context[] {
  const rules = declarations.map(({ rule }) => rule);
  const states = new Map<string, readonly string[]>([["", []]]);
  for (const rule of rules) {
    states.set(rule.states.toSorted().join("\n"), rule.states);
  }
  const widths = [
    ...new Set([
      0,
      ...rules.flatMap(({ maxWidth, minWidth }) => [minWidth, maxWidth]),
    ]),
  ]
    .filter(Number.isFinite)
    .toSorted((a, b) => a - b);
  const live = widths.findLast((width) => width <= viewport);
  return [...states.values()].flatMap((state) =>
    widths.map((width, index) => ({
      isLive: state.length === 0 && width === live,
      states: state,
      widths: [width, widths[index + 1] ?? Number.POSITIVE_INFINITY] as const,
    }))
  );
}

function appliesIn(
  { rule }: Declaration,
  { states, widths }: Context
): boolean {
  const [width] = widths;
  return (
    rule.minWidth <= width &&
    width < rule.maxWidth &&
    rule.states.every((state) => states.includes(state))
  );
}

/** Whether a rule sets `group` over the token's own value. */
function replaces(
  { isToken, rule }: Declaration,
  token: ClassRule,
  group: TokenGroup
): boolean {
  if (isToken) {
    return false;
  }
  const variable = token.yields.get(group);
  return (
    (variable !== undefined && rule.declared.has(variable)) ||
    (rule.writes.includes(group) && rule.rank > token.rank)
  );
}

/** What sets `group` in place of the token, from the rules that apply together, lowest rank first. */
function replacementOf(
  config: CompiledConfig,
  applied: { declarations: Declaration[]; tag: string },
  group: TokenGroup
): Pick<Replacement, "group" | "removed" | "setters" | "winner"> | null {
  const token = applied.declarations.findLast((entry) => carries(entry, group));
  if (!token) {
    return null;
  }
  const setters = applied.declarations
    .filter((entry) => replaces(entry, token.rule, group))
    .map(({ source }) => source);
  const allows = ({ utility }: Source): boolean =>
    isAllowed(config, applied.tag, { groups: [group], utility });
  const winner = setters.at(-1);
  if (!winner || allows(winner)) {
    return null;
  }
  return {
    group,
    removed: setters.findLast(allows) ?? token.source,
    setters: setters.filter((setter) => !allows(setter)),
    winner,
  };
}

/** What the rules set together, the last one written winning. */
function declaredBy(declarations: Declaration[]): [string, string][] {
  const declared = new Map<string, string>();
  for (const { rule } of declarations) {
    for (const [name, value] of rule.declared) {
      declared.delete(name);
      declared.set(name, value);
    }
  }
  for (const { rule } of declarations) {
    for (const variable of rule.yields.values()) {
      // Nothing sets it here, whatever the element holds at rest.
      declared.set(variable, declared.get(variable) ?? "initial");
    }
  }
  return [...declared];
}

function elsewhereOf({
  context,
  declarations,
  setters,
}: Replacement): Elsewhere {
  const kept = declarations.filter(({ source }) => !setters.includes(source));
  return {
    after: declaredBy(declarations),
    before: declaredBy(kept),
    widths: context.widths,
  };
}

/** Stretches the widths of a change over the next ones it applies at. */
function joined(known: Elsewhere, next: Elsewhere): Elsewhere {
  return known.widths[1] === next.widths[0]
    ? { ...known, widths: [known.widths[0], next.widths[1]] }
    : known;
}

function changesFrom(replacements: Replacement[]): PropertyChange[] {
  const changes = new Map<string, PropertyChange>();
  for (const replacement of replacements) {
    const { context, group, removed, winner } = replacement;
    const key = [group, removed.label, winner.label].join("\n");
    const change = { added: [winner.label], group, removed: [removed.label] };
    const known = changes.get(key);
    if (context.isLive || known?.appliesAtRest === true) {
      changes.set(key, { ...change, appliesAtRest: true });
    } else {
      const next = elsewhereOf(replacement);
      const elsewhere = known?.elsewhere ? joined(known.elsewhere, next) : next;
      changes.set(key, { ...change, appliesAtRest: false, elsewhere });
    }
  }
  return [...changes.values()];
}

/** In the order they are written. */
function overridesFrom(
  declarations: Declaration[],
  replacements: Replacement[]
): Override[] {
  const sources = new Set(declarations.map(({ source }) => source));
  return [...sources].flatMap((source) => {
    const groups = TOKEN_GROUPS.filter((group) =>
      replacements.some(
        (found) => found.group === group && found.setters.includes(source)
      )
    );
    return groups.length === 0
      ? []
      : [{ groups, label: source.label, target: source.target }];
  });
}

/** Finds what an element is written with that replaces a value its own text token carries, at every width and state. */
export function findTokenOverrides(
  config: CompiledConfig,
  element: WrittenElement,
  sheets: { groups: SheetGroups; rules: ClassRules }
): TokenOverrides {
  const fromClasses = classDeclarations(element, sheets.rules);
  const hasToken = fromClasses.some((entry) =>
    TOKEN_GROUPS.some((group) => carries(entry, group))
  );
  if (!hasToken) {
    return NOTHING_FOUND;
  }
  const { props, tag, viewport } = element;
  const written = [...fromClasses, ...styleDeclarations(props, sheets.groups)];
  const ranked = written.toSorted((a, b) => a.rule.rank - b.rule.rank);
  const contexts = contextsOf(written, viewport).map((context) => ({
    context,
    declarations: ranked.filter((entry) => appliesIn(entry, context)),
  }));
  const replacements = TOKEN_GROUPS.flatMap((group) =>
    contexts.flatMap(({ context, declarations }) => {
      const found = replacementOf(config, { declarations, tag }, group);
      return found ? [{ ...found, context, declarations }] : [];
    })
  );
  return {
    changes: changesFrom(replacements),
    overrides: overridesFrom(written, replacements),
  };
}
