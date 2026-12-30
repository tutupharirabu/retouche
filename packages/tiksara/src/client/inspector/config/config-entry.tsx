import { CONFIG_FILE, type EditorId } from "../../../protocol";
import { CodeHead, useSourceFile } from "../../code/code-panel";
import { SourcePath } from "../../code/source-path";
import { type CodeMarks, readSource } from "../../code/source-reading";
import { SourceView } from "../../code/source-view";
import { LineText } from "../../code/syntax/line-text";
import { syntaxLines } from "../../code/syntax/syntax-lines";
import type { SourceRequest } from "../../route/dev-route";
import type { DevRouteState } from "../../route/use-dev-route";
import { view } from "../../view/view";
import { spliceAllowEntry } from "./allow-splice";

const CONFIG_REQUEST: SourceRequest = {
  column: null,
  fileName: CONFIG_FILE,
  line: null,
};

const ADDED: CodeMarks = { change: "added", scope: "element", tokens: [] };

const EntrySnippet = view<{ entry: string }>(
  "EntrySnippet",
  { entry: null },
  (props) => () => {
    const { entry } = props;
    const indented = entry.split("\n").map((line) => ` ${line}`);
    const lines = syntaxLines(
      ["allow: [", ...indented, "]"].join("\n"),
      CONFIG_FILE
    );
    return (
      <>
        <div class="dt-code-head">
          <SourcePath line={null} path={CONFIG_FILE} />
        </div>
        <div class="dt-code-frame">
          <pre class="dt-code">
            <code class="dt-code-lines">
              {lines.map((line, index) => {
                const isEntry = index > 0 && index < lines.length - 1;
                return (
                  <span
                    class="dt-line"
                    data-marked={isEntry ? "true" : undefined}
                    key={index}
                  >
                    <span class="dt-line-number">{isEntry ? "+" : null}</span>
                    <span>
                      <LineText
                        change={ADDED.change}
                        line={line}
                        pattern={null}
                      />
                    </span>
                  </span>
                );
              })}
            </code>
          </pre>
        </div>
      </>
    );
  }
);

const ConfigFile = view<{ editor: EditorId; entry: string }>(
  "ConfigFile",
  { editor: null, entry: null },
  (props) => {
    const state = useSourceFile(() => CONFIG_REQUEST);
    return () => {
      const { editor, entry } = props;
      const current = state.value;
      if (current.kind === "loading") {
        return <p class="dt-status">Opening the file...</p>;
      }
      const spliced =
        current.kind === "ready"
          ? spliceAllowEntry(current.file.code, entry)
          : null;
      if (!(current.kind === "ready" && spliced)) {
        return <EntrySnippet entry={entry} />;
      }
      const { inserted } = spliced;
      const file = { ...current.file, line: inserted.start };
      const reading = readSource(
        { ...file, code: spliced.code, elementLines: inserted },
        ADDED
      );
      return (
        <>
          <CodeHead editor={editor} file={file} />
          <SourceView
            key={entry}
            marks={ADDED}
            reading={{ ...reading, inserted }}
          />
        </>
      );
    };
  }
);

export const ConfigEntry = view<{ entry: string; route: DevRouteState }>(
  "ConfigEntry",
  { entry: null, route: null },
  (props) => () => {
    const { entry, route } = props;
    return route.kind === "ready" ? (
      <ConfigFile editor={route.status.editor} entry={entry} />
    ) : (
      <EntrySnippet entry={entry} />
    );
  }
);
