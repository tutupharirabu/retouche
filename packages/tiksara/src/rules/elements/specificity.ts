import { maskNested, subjectClasses } from "../selector-classes";

const PART =
  /#[^\s.#:[\]()>+~,*]+|\.[^\s.#:[\]()>+~,*]+|\[_*\]|::?[\w-]+(?:\(_*\))?|[a-z][\w-]*/gi;
const LEGACY_ELEMENT = /^:(?:before|after|first-line|first-letter)$/i;
const TAKES_ARGUMENTS = /^:(?:is|not|has)\(/i;
const ID = 1_000_000;
const CLASS = 1000;

function selectorParts(selector: string): string[] {
  const parts: string[] = [];
  let start = 0;
  for (const { index } of `${maskNested(selector)},`.matchAll(/,/g)) {
    parts.push(selector.slice(start, index));
    start = index + 1;
  }
  return parts;
}

function weightOf(part: string, written: string): number {
  if (part.startsWith("#")) {
    return ID;
  }
  if (TAKES_ARGUMENTS.test(part)) {
    const list = written.slice(written.indexOf("(") + 1, -1);
    return Math.max(...selectorParts(list).map(weigh));
  }
  if (part.toLowerCase().startsWith(":where(")) {
    return 0;
  }
  const isElement =
    /^[a-z]/i.test(part) || part.startsWith("::") || LEGACY_ELEMENT.test(part);
  return isElement ? 1 : CLASS;
}

function weigh(selector: string): number {
  let weight = 0;
  for (const { 0: part, index } of maskNested(selector).matchAll(PART)) {
    weight += weightOf(part, selector.slice(index, index + part.length));
  }
  return weight;
}

/** How strongly a selector applies to an element through `className`: the higher wins. */
export function specificityOf(selector: string, className: string): number {
  const through = selectorParts(selector).filter((part) =>
    subjectClasses(part).includes(className)
  );
  return Math.max(0, ...through.map(weigh));
}
