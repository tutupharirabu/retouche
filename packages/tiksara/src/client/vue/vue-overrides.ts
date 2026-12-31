import { findOverrides, type Override } from "../../rules/find-overrides";
import type { CallProps } from "../../rules/props/prop-readings";
import type {
  ComponentOverride,
  ScanOptions,
} from "../overrides/scan-overrides";
import { swapProps } from "../overrides/strip/stripped-props";
import { readSheetGroups } from "../stylesheets/sheet-groups";
import {
  firstElement,
  sourceOfInstance,
  type VueInstance,
  vueInstances,
  vueName,
  type VueVNode,
  writtenVNode,
} from "./vue-tree";

const FULL_PROPS = 16;
const KEBAB = /-(?<letter>\w)/gu;

type Identity =
  | Element
  | VueInstance["type"]
  | NonNullable<VueInstance["render"]>;

const ids = new WeakMap<Identity, number>();
// Below zero, so they never clash with ids handed out elsewhere.
let nextId = -1;

export function idOf(identity: Identity): number {
  const id = ids.get(identity) ?? nextId--;
  ids.set(identity, id);
  return id;
}

/** The name the rules and the config know a prop by. */
function readName(key: string): string {
  return key === "class"
    ? "className"
    : key.replaceAll(KEBAB, (_, letter: string) => letter.toUpperCase());
}

function readProps(props: CallProps | null): CallProps {
  return Object.fromEntries(
    Object.entries(props ?? {}).map(([key, value]) => [readName(key), value])
  );
}

// Hot reload swaps the render function in place.
export function hotRevision(...instances: VueInstance[]): string {
  return instances.map(({ render, type }) => idOf(render ?? type)).join(".");
}

function siteKey(instance: VueInstance, writer: VueInstance): string {
  const { callSite } = sourceOfInstance(instance);
  return callSite
    ? `${callSite.fileName}:${callSite.line}:${callSite.column}`
    : `vue:${idOf(writer.type)}`;
}

export function scanVue({
  components,
  config,
}: ScanOptions): ComponentOverride[] {
  const instances = vueInstances();
  if (instances.length === 0) {
    return [];
  }
  const sheetGroups = readSheetGroups();
  return instances.flatMap((instance): ComponentOverride[] => {
    const named = vueName(instance);
    const component =
      named !== null && components.includes(named) ? named : null;
    const { ctx: writer } = writtenVNode(instance);
    const writerName = vueName(writer);
    if (
      component === null ||
      !writer ||
      (writerName !== null && components.includes(writerName))
    ) {
      return [];
    }
    const overrides = findOverrides(
      config,
      { component, props: readProps(instance.vnode.props) },
      sheetGroups
    );
    return overrides.length === 0
      ? []
      : [
          {
            component,
            id: idOf(instance),
            instance,
            kind: "component",
            node: firstElement(instance),
            overrides,
            revision: hotRevision(instance, writer),
            site: siteKey(instance, writer),
          },
        ];
  });
}

/** Renders the component at once, as when its parent hands it a new vnode. */
function renderAs(instance: VueInstance, vnode: VueVNode): void {
  // Vue's compiler lists the props that can change: a static class is not among them.
  instance.next = { ...vnode, patchFlag: FULL_PROPS };
  instance.update();
}

function strippedProps(
  props: CallProps | null,
  overrides: readonly Override[]
): CallProps {
  const { stripped } = swapProps(readProps(props), overrides);
  return Object.fromEntries(
    Object.entries(props ?? {}).map(([key, value]) => {
      const name = readName(key);
      return [key, name in stripped ? stripped[name] : value];
    })
  );
}

export function stripVue(
  instance: VueInstance,
  overrides: readonly Override[]
): () => void {
  if (instance.isUnmounted) {
    return () => {};
  }
  const written = instance.vnode;
  renderAs(instance, {
    ...written,
    props: strippedProps(written.props, overrides),
  });
  const stripped = instance.vnode;
  return () => {
    if (instance.isUnmounted) {
      return;
    }
    // The parent may have handed over a newer vnode meanwhile, without rendering when it looked the same.
    const current = instance.vnode === stripped ? written : instance.vnode;
    renderAs(instance, current);
    // The parent's tree holds this very object.
    current.el = instance.vnode.el;
    instance.vnode = current;
  };
}
