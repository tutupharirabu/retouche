import { writeVueSite } from "../../source/vue-site";
import { INSTALLED_PACKAGE } from "../../stamp/stamped-files";

// Values of the compiler's NodeTypes, ElementTypes and ConstantTypes.
const ELEMENT = 1;
const SIMPLE_EXPRESSION = 4;
const DIRECTIVE = 7;
const COMPONENT_TAG = 1;
const NOT_CONSTANT = 0;
const CAN_STRINGIFY = 3;

interface TemplateNode {
  loc: { start: { column: number; line: number } };
  props?: unknown[];
  tagType?: number;
  type: number;
}

interface TransformContext {
  filename: string;
  ssr: boolean;
}

/**
 * Adds a vnode hook that does nothing but name the place of its tag. Vue keeps vnode hooks out
 * of a component's props and attributes, so neither the app nor the DOM sees it.
 */
export function markVueSite(
  node: TemplateNode,
  { filename, ssr }: TransformContext
): void {
  const isTag =
    node.type === ELEMENT && (node.tagType ?? COMPONENT_TAG) <= COMPONENT_TAG;
  if (!isTag || ssr || INSTALLED_PACKAGE.test(filename)) {
    return;
  }
  const { loc } = node;
  const { column, line } = loc.start;
  const site = writeVueSite({ column, fileName: filename, line });
  node.props?.push({
    arg: {
      constType: CAN_STRINGIFY,
      content: "vue:before-unmount",
      isStatic: true,
      loc,
      type: SIMPLE_EXPRESSION,
    },
    exp: {
      constType: NOT_CONSTANT,
      content: JSON.stringify(site),
      isStatic: false,
      loc,
      type: SIMPLE_EXPRESSION,
    },
    loc,
    modifiers: [],
    name: "on",
    type: DIRECTIVE,
  });
}

interface VuePluginApi {
  options: {
    template?: { compilerOptions?: { nodeTransforms?: unknown[] } };
  };
}

function isVuePluginApi(api: unknown): api is VuePluginApi {
  return typeof api === "object" && api !== null && "options" in api;
}

/** Has @vitejs/plugin-vue mark every template it compiles. */
export function markVueTemplates(
  plugins: readonly { api?: unknown; name: string }[]
): void {
  const api = plugins.find(({ name }) => name === "vite:vue")?.api;
  if (!isVuePluginApi(api)) {
    return;
  }
  const { template } = api.options;
  const nodeTransforms = template?.compilerOptions?.nodeTransforms ?? [];
  if (nodeTransforms.includes(markVueSite)) {
    return;
  }
  api.options = {
    ...api.options,
    template: {
      ...template,
      compilerOptions: {
        ...template?.compilerOptions,
        nodeTransforms: [...nodeTransforms, markVueSite],
      },
    },
  };
}
