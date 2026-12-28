import { computed, type ComputedRef, shallowRef } from "vue";

import type { EditorId, SourceFile } from "../../protocol";
import {
  DevRouteError,
  fetchSourceFile,
  type SourceRequest,
} from "../route/dev-route";
import { PairingBlockedError } from "../route/pairing-blocked-error";
import { EditorIcon } from "../shell/icons";
import { afterRender } from "../view/after-render";
import { view } from "../view/view";
import { editorUrl } from "./editor-url";
import { SourcePath } from "./source-path";
import { type CodeMarks, readSource } from "./source-reading";
import { SourceView } from "./source-view";

type SourceState =
  | { kind: "failed"; message: string }
  | { kind: "loading" }
  | { file: SourceFile; fileName: string; kind: "ready" };

interface LoadedSource {
  request: SourceRequest;
  state: SourceState;
}

const LOADING: SourceState = { kind: "loading" };
const UNANSWERED =
  "The dev server didn’t answer. Check that it is running, then come back to this page.";

async function readSourceState(request: SourceRequest): Promise<SourceState> {
  try {
    const file = await fetchSourceFile(request);
    return { file, fileName: request.fileName, kind: "ready" };
  } catch (error) {
    const isExplained =
      error instanceof DevRouteError || error instanceof PairingBlockedError;
    return {
      kind: "failed",
      message: isExplained ? error.message : UNANSWERED,
    };
  }
}

export function useSourceFile(
  request: () => SourceRequest
): ComputedRef<SourceState> {
  const loaded = shallowRef<LoadedSource | null>(null);
  afterRender(
    () => [request()],
    ([current]) => {
      let isCurrent = true;
      let hasFailed = false;
      const load = async () => {
        hasFailed = false;
        const state = await readSourceState(current);
        if (isCurrent) {
          hasFailed = state.kind === "failed";
          loaded.value = { request: current, state };
        }
      };
      const onFocus = () => {
        if (hasFailed) {
          void load();
        }
      };
      void load();
      window.addEventListener("focus", onFocus);
      return () => {
        isCurrent = false;
        window.removeEventListener("focus", onFocus);
      };
    }
  );
  return computed(() => {
    const current = request();
    const found = loaded.value;
    if (found?.request === current) {
      return found.state;
    }
    const shown = found?.state;
    return shown?.kind === "ready" && shown.fileName === current.fileName
      ? shown
      : LOADING;
  });
}

export const EDITOR_NAME = "Open in editor";

const EditorLink = view<{ href: string; title: string }>(
  "EditorLink",
  { href: null, title: null },
  (props) => () => (
    <a
      aria-label={EDITOR_NAME}
      class="icon-btn"
      href={props.href}
      title={props.title}
    >
      <EditorIcon />
    </a>
  )
);

export const CodeHead = view<{
  editor: EditorId | null;
  file: SourceFile;
}>("CodeHead", { editor: null, file: null }, (props) => () => {
  const { absolutePath, column, line, path } = props.file;
  const { editor } = props;
  return (
    <div class="dt-code-head">
      <SourcePath line={line} path={path} />
      {editor !== null && (
        <EditorLink
          href={editorUrl(editor, { absolutePath, column, line })}
          title={EDITOR_NAME}
        />
      )}
    </div>
  );
});

export const CodePanel = view<{
  editor: EditorId | null;
  marks: CodeMarks;
  request: SourceRequest;
}>("CodePanel", { editor: null, marks: null, request: null }, (props) => {
  const state = useSourceFile(() => props.request);
  return () => {
    const current = state.value;
    if (current.kind === "loading") {
      return <p class="dt-status">Opening the file…</p>;
    }
    if (current.kind === "failed") {
      return <p class="dt-error">{current.message}</p>;
    }
    const { file } = current;
    return (
      <>
        <CodeHead editor={props.editor} file={file} />
        <SourceView
          key={`${file.path}:${file.line}`}
          marks={props.marks}
          reading={readSource(file, props.marks)}
        />
      </>
    );
  };
});
