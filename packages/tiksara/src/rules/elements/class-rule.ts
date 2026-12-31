import type { WatchedGroup } from "../class-groups";

/** What a text token can carry besides its size, by CSS property. */
export const TOKEN_GROUPS = [
  "font-weight",
  "line-height",
  "letter-spacing",
] as const satisfies readonly WatchedGroup[];

export type TokenGroup = (typeof TOKEN_GROUPS)[number];

export const IMPORTANT_RANK = 1_000_000_000;

/** What one stylesheet rule does to the text of an element with its class. */
export interface ClassRule {
  /** The text properties and custom properties it sets, with their values as written. */
  declared: ReadonlyMap<string, string>;
  /** Whether it sets a font size, as only a text token does. */
  hasSize: boolean;
  /** Exclusive, in px. */
  maxWidth: number;
  minWidth: number;
  /** The selector an element has to match, when having the class is not enough. */
  needs: string | null;
  /** Its place in the cascade: the highest wins. */
  rank: number;
  /** Everything the rule waits for besides a viewport width. */
  states: readonly string[];
  /** The groups it sets. */
  writes: readonly TokenGroup[];
  /** The custom property a group gives way to, as Tailwind 4's `var(--tw-leading, 1.3)` does. */
  yields: ReadonlyMap<TokenGroup, string>;
}

export type ClassRules = ReadonlyMap<string, readonly ClassRule[]>;
