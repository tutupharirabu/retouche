import { type PropertyChange, widthsText } from "../../rules/class-diff";
import { parseClassToken } from "../../rules/class-token";
import type { OverrideInstance } from "../overrides/scan-overrides";
import {
  type ComputedReading,
  type OverrideMeasurement,
  readingOf,
} from "../overrides/strip/strip-override";
import type { SourceRequest } from "../route/dev-route";

export interface OverrideFacts {
  callSite: SourceRequest | null;
  changes: PropertyChange[];
  instance: OverrideInstance;
  measurement: OverrideMeasurement | null;
}

export function locationOf(callSite: SourceRequest | null): string {
  if (!callSite) {
    return "";
  }
  const line = callSite.line === null ? "" : `:${callSite.line}`;
  return ` in ${callSite.fileName}${line}`;
}

function codeList(tokens: string[]): string {
  return tokens.map((token) => `\`${token}\``).join(" ");
}

function changeLine(
  change: PropertyChange,
  measured: Pick<ComputedReading, "after" | "before"> | null
): string {
  const replaced =
    change.removed.length > 0
      ? `replaces ${codeList(change.removed)}`
      : "overrides the value the component inherits";
  const isMeasured =
    measured !== null && measured.before !== null && measured.before !== "";
  const values = isMeasured ? ` (${measured.before} → ${measured.after})` : "";
  const widths = widthsText(change);
  const place = widths === null ? "" : `, ${widths}`;
  return `- ${change.group}: ${codeList(change.added)} ${replaced}${values}${place}.`;
}

function factLines(facts: OverrideFacts): string[] {
  const { component, kind } = facts.instance;
  const found =
    kind === "element"
      ? "an override of a text token, a class that sets a font size and more,"
      : "a call-site typography override";
  return [
    `Tiksara found ${found} on <${component}>${locationOf(facts.callSite)}.`,
    "",
    "Overridden properties:",
    ...facts.changes.map((change) =>
      changeLine(change, readingOf(change, facts.measurement))
    ),
  ];
}

function stringList(values: string[]): string {
  return `[${values.map((value) => JSON.stringify(value)).join(", ")}]`;
}

function propertiesBeyondClasses(instance: OverrideInstance): string[] {
  return [
    ...new Set(
      instance.overrides.flatMap(({ groups, target }) =>
        target.kind === "class" ? [] : groups
      )
    ),
  ];
}

export function allowEntryOf(instance: OverrideInstance): string {
  const classes = instance.overrides.flatMap(({ target }) =>
    target.kind === "class" ? [parseClassToken(target.token).utility] : []
  );
  const properties = propertiesBeyondClasses(instance);
  const fields = [
    `component: ${JSON.stringify(instance.component)}`,
    classes.length > 0 ? `classes: ${stringList([...new Set(classes)])}` : "",
    properties.length > 0 ? `properties: ${stringList(properties)}` : "",
  ];
  return [
    "{",
    ...fields.filter(Boolean).map((field) => `  ${field},`),
    "}",
  ].join("\n");
}

function allowScope(instance: OverrideInstance): string {
  const properties = propertiesBeyondClasses(instance);
  const isElement = instance.kind === "element";
  const place = isElement ? "one" : "call site";
  const ways = isElement ? "class or style" : "class, style or prop";
  const scope = `The entry applies to every <${instance.component}>, not only this ${place}.`;
  return properties.length > 0
    ? `${scope} Its \`properties\` let through every ${properties.join(", ")} override on <${instance.component}>, by ${ways}.`
    : scope;
}

export function existingVariantPrompt(facts: OverrideFacts): string {
  const { component } = facts.instance;
  return [
    ...factLines(facts),
    "",
    `This override is not wanted. Remove the overriding classes, styles or props listed above from the call site and reach the design through a variant or prop <${component}> already has. If none fits, stop and say which comes closest. Leave <${component}> and tiksara.config.ts unchanged.`,
  ].join("\n");
}

export function newVariantPrompt(facts: OverrideFacts): string {
  const { component } = facts.instance;
  return [
    ...factLines(facts),
    "",
    `<${component}> has no variant for this design yet. Add one to <${component}> that carries the overriding styles, named for its role rather than its values. Then use it at the call site in place of the overriding classes, styles or props listed above. Leave tiksara.config.ts unchanged.`,
  ].join("\n");
}

export function existingTokenPrompt(facts: OverrideFacts): string {
  return [
    ...factLines(facts),
    "",
    "This override is not wanted. Remove the overriding classes or styles listed above from the tag. If another text token already has these values, use that token instead. If none does, keep the current token and say which one comes closest. Leave the theme, the stylesheets and tiksara.config.ts unchanged.",
  ].join("\n");
}

export function newTokenPrompt(facts: OverrideFacts): string {
  return [
    ...factLines(facts),
    "",
    "No text token has this design yet. Add one where the project defines its other text tokens, such as the Tailwind theme or a stylesheet, the same way they are written, named for its role rather than its values: the font size of the token used now, with the overriding values. Then use it on the tag in place of that token and the overriding classes or styles. Leave tiksara.config.ts unchanged.",
  ].join("\n");
}

export function allowPrompt(facts: OverrideFacts): string {
  const written = facts.instance.kind === "element" ? "tag" : "call site";
  return [
    ...factLines(facts),
    "",
    "This override is intended. Add this entry to the `allow` array in tiksara.config.ts so Tiksara stops reporting it:",
    "",
    allowEntryOf(facts.instance),
    "",
    `${allowScope(facts.instance)} Leave the ${written} unchanged.`,
  ].join("\n");
}
