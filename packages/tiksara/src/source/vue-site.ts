import type { CallProps } from "../rules/props/prop-readings";

/** Where a tag is written in a `.vue` file. Lines and columns start at 1, as Vue's compiler counts them. */
export interface VueSite {
  column: number;
  fileName: string;
  line: number;
}

const SITE = /rt:(?<file>[^:]+):(?<line>\d+):(?<column>\d+)/u;

export function writeVueSite({ column, fileName, line }: VueSite): string {
  return `rt:${encodeURIComponent(fileName)}:${line}:${column}`;
}

function isHook(value: unknown): value is () => void {
  return typeof value === "function";
}

/** Reads the site from the source of the vnode hook the build added, without calling the app's own hooks. */
export function readVueSite(props: CallProps | null): VueSite | null {
  const hooks = [props?.onVnodeBeforeUnmount].flat().filter(isHook);
  for (const hook of hooks) {
    const found = SITE.exec(String(hook));
    if (found?.groups) {
      const { column, file = "", line } = found.groups;
      return {
        column: Number(column),
        fileName: decodeURIComponent(file),
        line: Number(line),
      };
    }
  }
  return null;
}
