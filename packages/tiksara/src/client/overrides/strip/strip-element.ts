import { classTokens } from "../../../rules/class-token";
import { TOKEN_GROUPS } from "../../../rules/elements/class-rule";
import type { Override } from "../../../rules/find-overrides";
import {
  styleSchema,
  unsetValueSchema,
} from "../../../rules/props/style-object";
import { cssProperty, isCustomProperty } from "../../../rules/style-groups";
import { animationsOf } from "../../motion/followers";
import { elementProps } from "../../vue/vue-tree";
import type { ElementOverride } from "../scan-overrides";

// A line height in em follows the size, so a size on its way would show in it.
const TEXT_PROPERTIES = ["font-size", ...TOKEN_GROUPS];

function stripClass(node: Element, overrides: Override[]): () => void {
  // A null base leaves nothing in the class's place.
  const bases = new Map(
    overrides.flatMap(({ target }) =>
      target.kind === "class"
        ? [[target.token, target.base ?? null] as const]
        : []
    )
  );
  const original = node.getAttribute("class") ?? "";
  const tokens = classTokens(original);
  const removed = tokens.filter((token) => bases.has(token));
  if (removed.length === 0) {
    return () => {};
  }
  const written = elementProps(node).class;
  const shown = tokens.flatMap((token) =>
    bases.has(token) ? (bases.get(token) ?? []) : token
  );
  const stripped = shown.join(" ");
  node.setAttribute("class", stripped);
  return () => {
    // Vue writes a class it changes whole, so the page already shows the newest one.
    if (elementProps(node).class !== written) {
      return;
    }
    if (node.getAttribute("class") === stripped) {
      node.setAttribute("class", original);
      return;
    }
    node.classList.remove(...shown.filter((token) => !tokens.includes(token)));
    node.classList.add(...removed);
  };
}

export function inlineStyleOf(node: Element): CSSStyleDeclaration | null {
  return "style" in node && node.style instanceof CSSStyleDeclaration
    ? node.style
    : null;
}

function stripStyle(node: Element, overrides: Override[]): () => void {
  const style = inlineStyleOf(node);
  const removed = overrides.flatMap(({ target }) => {
    if (target.kind !== "style" || !style) {
      return [];
    }
    const { property: key } = target;
    const name = isCustomProperty(key) ? key : cssProperty(key);
    const value = style.getPropertyValue(name);
    return [{ key, name, priority: style.getPropertyPriority(name), value }];
  });
  if (!style || removed.length === 0) {
    return () => {};
  }
  const original = node.getAttribute("style") ?? "";
  for (const { name } of removed) {
    style.removeProperty(name);
  }
  const stripped = node.getAttribute("style");
  return () => {
    const written = styleSchema.safeParse(elementProps(node).style).data ?? {};
    // Vue writes a style it changes property by property: what it set or dropped meanwhile stays so.
    const missing = removed.filter(
      ({ key, name }) =>
        !unsetValueSchema.safeParse(written[key]).success &&
        style.getPropertyValue(name) === ""
    );
    if (
      missing.length === removed.length &&
      node.getAttribute("style") === stripped
    ) {
      node.setAttribute("style", original);
      return;
    }
    for (const { name, priority, value } of missing) {
      style.setProperty(name, value, priority);
    }
  };
}

/** Lands the text properties a page transitions, so they read and show at once. */
export function skipTransitions(node: Element): void {
  for (const animation of animationsOf(node)) {
    if (
      "transitionProperty" in animation &&
      TEXT_PROPERTIES.some((name) => name === animation.transitionProperty)
    ) {
      animation.cancel();
    }
  }
}

/** Takes the overrides off the element itself, and returns what puts them back. */
export function stripElement({ node, overrides }: ElementOverride): () => void {
  const restoreClass = stripClass(node, overrides);
  const restoreStyle = stripStyle(node, overrides);
  skipTransitions(node);
  return () => {
    restoreClass();
    restoreStyle();
    skipTransitions(node);
  };
}
