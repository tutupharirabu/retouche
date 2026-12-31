import { classTokens } from "../../rules/class-token";
import type { ClassRules } from "../../rules/elements/class-rule";
import {
  findTokenOverrides,
  type TokenOverrides,
} from "../../rules/elements/token-overrides";
import {
  classNameSchema,
  type CompiledConfig,
  type Override,
} from "../../rules/find-overrides";
import type { CallProps } from "../../rules/props/prop-readings";
import { styleSchema } from "../../rules/props/style-object";
import type { ElementOverride, ScanOptions } from "../overrides/scan-overrides";
import { readClassRules } from "../stylesheets/class-rules";
import { readSheetGroups } from "../stylesheets/sheet-groups";
import { hotRevision, idOf } from "./vue-overrides";
import {
  elementProps,
  isInApp,
  passedThrough,
  siteOf,
  type VueInstance,
  vueName,
  type VueVNode,
} from "./vue-tree";

interface KnownElements {
  config: CompiledConfig;
  found: Map<string, Findings>;
  /** The selectors an element of each class name has to be tried against. */
  needs: Map<string, readonly string[]>;
  rules: ClassRules;
  viewport: number;
}

interface Findings extends TokenOverrides {
  revision: string;
}

const KNOWN_ELEMENTS_LIMIT = 4000;

let known: KnownElements | null = null;

function classNameOf(props: CallProps): string {
  const className = classNameSchema.safeParse(props.class);
  return className.success ? className.data : "";
}

function writesAny(props: CallProps, overrides: readonly Override[]): boolean {
  const tokens = classTokens(classNameOf(props));
  const style = styleSchema.safeParse(props.style);
  return overrides.some(({ target }) =>
    target.kind === "class"
      ? tokens.includes(target.token)
      : target.kind === "style" &&
        style.success &&
        target.property in style.data
  );
}

function knownFor(
  config: CompiledConfig,
  rules: ClassRules,
  viewport: number
): KnownElements {
  if (
    known?.config !== config ||
    known.rules !== rules ||
    known.viewport !== viewport ||
    known.found.size >= KNOWN_ELEMENTS_LIMIT
  ) {
    known = { config, found: new Map(), needs: new Map(), rules, viewport };
  }
  return known;
}

function needsOf(
  className: string,
  { needs, rules }: KnownElements
): readonly string[] {
  const cached = needs.get(className);
  if (cached) {
    return cached;
  }
  const found = new Set(
    classTokens(className).flatMap((token) =>
      (rules.get(token) ?? []).flatMap((rule) => rule.needs ?? [])
    )
  );
  needs.set(className, [...found]);
  return [...found];
}

function matchesSelector(node: Element, selector: string): boolean {
  try {
    return node.matches(selector);
  } catch {
    return false;
  }
}

/** Reads what an element is written with. Pages repeat the same few classes, so each is worked out once. */
function findingsReader(
  config: CompiledConfig
): (node: Element, props: CallProps) => Findings {
  const sheets = { groups: readSheetGroups(), rules: readClassRules() };
  const viewport = window.innerWidth;
  const remembered = knownFor(config, sheets.rules, viewport);
  return (node, props) => {
    const className = classNameOf(props);
    const tag = node.localName;
    const matched = new Set(
      needsOf(className, remembered).filter((selector) =>
        matchesSelector(node, selector)
      )
    );
    const key = [tag, className, ...matched].join("\n");
    const isStyled = Boolean(props.style);
    const cached = isStyled ? undefined : remembered.found.get(key);
    if (cached) {
      return cached;
    }
    const matches = (selector: string) => matched.has(selector);
    const findings = findTokenOverrides(
      config,
      { className, matches, props, tag, viewport },
      sheets
    );
    const read = { ...findings, revision: JSON.stringify(findings.changes) };
    if (!isStyled) {
      remembered.found.set(key, read);
    }
    return read;
  };
}

type WrittenSite = Pick<ElementOverride, "site" | "source">;

/** Where the app wrote a tag, or null for one a library draws. */
function writtenSite(
  written: VueVNode,
  writer: VueInstance
): WrittenSite | null {
  const marked = siteOf(written);
  if (marked) {
    const { column, fileName, line } = marked;
    return { site: `${fileName}:${line}:${column}`, source: marked };
  }
  if (!isInApp(writer)) {
    return null;
  }
  const { __file: fileName } = writer.type;
  return {
    site: `vue:${idOf(writer.type)}`,
    source:
      fileName === undefined ? null : { column: null, fileName, line: null },
  };
}

/** Finds the plain elements the app writes with something that replaces a value of their own text token. */
export function scanElements({
  components,
  config,
}: ScanOptions): ElementOverride[] {
  const findingsOf = findingsReader(config);
  const elements = [...document.body.querySelectorAll("[class]")];
  return elements.flatMap((node): ElementOverride[] => {
    // Read as written: the DOM also holds transition classes, and lacks what is held off to compare.
    const { changes, overrides, revision } = findingsOf(
      node,
      elementProps(node)
    );
    if (overrides.length === 0) {
      return [];
    }
    const passed = passedThrough(node, (outer) => writesAny(outer, overrides));
    const written = passed.at(-1);
    const writer = written?.ctx;
    const place = written && writer ? writtenSite(written, writer) : null;
    const isWatched = passed.some(({ ctx }) =>
      components.includes(vueName(ctx) ?? "")
    );
    if (!(writer && place) || isWatched) {
      return [];
    }
    return [
      {
        ...place,
        changes,
        component: node.localName,
        id: idOf(node),
        kind: "element",
        node,
        overrides,
        revision: `${hotRevision(writer)} ${revision}`,
      },
    ];
  });
}
