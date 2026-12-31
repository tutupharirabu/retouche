import type { CallProps } from "../../rules/props/prop-readings";
import { readVueSite, type VueSite } from "../../source/vue-site";
import { WIDGET_MARKER } from "../shell/widget-events";

// Vue marks some of these fields internal and leaves them out of its types.
export interface VueVNode {
  children: unknown;
  component: VueInstance | null;
  /** The component whose template writes this vnode, slot content included. */
  ctx: VueInstance | null;
  el: Node | null;
  patchFlag: number;
  props: CallProps | null;
  suspense: { activeBranch: VueVNode | null } | null;
}

export interface VueInstance {
  isUnmounted: boolean;
  next: VueVNode | null;
  render: object | null;
  /** Missing until an async setup resolves. */
  subTree: VueVNode | null | undefined;
  type: object & {
    __file?: string;
    /** Set by the build on what hot reload can swap, so never on a prebuilt library. */
    __hmrId?: string;
    __name?: string;
    name?: string;
  };
  update: () => void;
  vnode: VueVNode;
}

type VueNode = Node & {
  /** On an element, in development. */
  __vnode?: VueVNode;
  /** On the container of an app. */
  _vnode?: VueVNode | null;
};

export interface VueSource {
  callSite: VueSite | null;
  component: VueSite | null;
  owner: VueInstance;
}

const ASYNC_WRAPPER = "AsyncComponentWrapper";
const INSTALLED_PACKAGE = /[\\/]node_modules[\\/]/u;
const SFC_NAME = /(?<name>[^\\/]+)\.vue$/u;

function isVNode(value: unknown): value is VueVNode {
  return typeof value === "object" && value !== null && "__v_isVNode" in value;
}

function childVNodes({ children, component, suspense }: VueVNode): VueVNode[] {
  if (component) {
    return component.subTree ? [component.subTree] : [];
  }
  if (suspense) {
    return suspense.activeBranch ? [suspense.activeBranch] : [];
  }
  return Array.isArray(children) ? children.filter(isVNode) : [];
}

function findVNode(
  roots: VueVNode[],
  matches: (vnode: VueVNode) => boolean
): VueVNode | null {
  const pending = roots.toReversed();
  for (let vnode = pending.pop(); vnode; vnode = pending.pop()) {
    if (matches(vnode)) {
      return vnode;
    }
    for (const child of childVNodes(vnode).toReversed()) {
      pending.push(child);
    }
  }
  return null;
}

const OVERLAY_SELECTOR = `[${WIDGET_MARKER}]`;

function isOverlayContainer(container: VueNode): boolean {
  return (
    container instanceof Element &&
    (container.hasAttribute(WIDGET_MARKER) ||
      container.closest(OVERLAY_SELECTOR) !== null)
  );
}

function appRoots(): VueVNode[] {
  // An app that hydrates, as Nuxt's does, leaves no `data-v-app` on its container.
  const containers = new Set<VueNode>([
    document.body,
    ...document.body.children,
    ...document.querySelectorAll("[data-v-app]"),
  ]);
  return [...containers].flatMap((container) =>
    isOverlayContainer(container) ? [] : (container._vnode ?? [])
  );
}

export function vueInstances(): VueInstance[] {
  const found: VueInstance[] = [];
  findVNode(appRoots(), ({ component }) => {
    if (component) {
      found.push(component);
    }
    return false;
  });
  return found;
}

export function vueName(
  instance: VueInstance | null | undefined
): string | null {
  if (!instance) {
    return null;
  }
  const { __file: file = "", __name: compiled, name } = instance.type;
  // Vue names no component whose file is a template alone.
  return name ?? compiled ?? SFC_NAME.exec(file)?.groups?.name ?? null;
}

/** Whether the app wrote the component, rather than a library it installed. */
export function isInApp({ type }: VueInstance): boolean {
  return type.__file === undefined
    ? type.__hmrId !== undefined
    : !INSTALLED_PACKAGE.test(type.__file);
}

/** The vnode as a template writes it: an async component is written as its wrapper. */
export function writtenVNode({ vnode }: VueInstance): VueVNode {
  let written = vnode;
  while (written.ctx && vueName(written.ctx) === ASYNC_WRAPPER) {
    written = written.ctx.vnode;
  }
  return written;
}

export function firstElement(instance: VueInstance): Element | null {
  const found = findVNode(
    [instance.vnode],
    ({ component, el }) => !component && el instanceof Element
  );
  return found?.el instanceof Element ? found.el : null;
}

export function siteOf(vnode: VueVNode | null): VueSite | null {
  return readVueSite(vnode?.props ?? null);
}

export function sourceOfInstance(owner: VueInstance): VueSource {
  const written = findVNode(
    owner.subTree ? [owner.subTree] : [],
    (vnode) => vnode.ctx === owner && siteOf(vnode) !== null
  );
  return {
    callSite: siteOf(writtenVNode(owner)),
    component: siteOf(written),
    owner,
  };
}

export function elementProps(element: VueNode): CallProps {
  return element.__vnode?.props ?? {};
}

/** The tags an element's class or style came through, from its own to the one that wrote it. */
export function passedThrough(
  element: VueNode,
  passes: (props: CallProps) => boolean
): VueVNode[] {
  const passed: VueVNode[] = [];
  let vnode: VueVNode | null | undefined = element.__vnode;
  while (vnode) {
    passed.push(vnode);
    const ctx: VueInstance | null = vnode.ctx;
    const outer: VueVNode | null = ctx && writtenVNode(ctx);
    const isPassed: boolean =
      outer !== null &&
      passes(outer.props ?? {}) &&
      (!siteOf(vnode) || (ctx !== null && firstElement(ctx) === element));
    vnode = isPassed ? outer : null;
  }
  return passed;
}

/** Climbs out of the parts a library draws, which carry no site, to the tag the app wrote. */
function writtenInApp(host: VueVNode): VueVNode {
  for (
    let vnode: VueVNode | undefined = host;
    vnode;
    vnode = vnode.ctx?.vnode
  ) {
    if (siteOf(vnode)) {
      return vnode;
    }
  }
  return host;
}

export function sourceOfElement(element: VueNode): VueSource | null {
  const host = element.__vnode;
  if (!host) {
    return null;
  }
  const written = writtenInApp(host);
  const { component: part, ctx: writer } = written;
  // A library part keeps its own name, unless it is all its writer draws.
  if (part && writer?.subTree !== written) {
    return { callSite: siteOf(written), component: null, owner: part };
  }
  return (
    writer && {
      callSite: siteOf(writtenVNode(writer)),
      component: siteOf(written),
      owner: writer,
    }
  );
}
