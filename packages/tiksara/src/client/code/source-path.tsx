import { view } from "../view/view";

export const SourcePath = view<{
  line: number | null;
  path: string;
}>("SourcePath", { line: null, path: null }, (props) => () => {
  const { line, path } = props;
  const fileStart = path.lastIndexOf("/") + 1;
  const location = line === null ? path : `${path}:${line}`;
  return (
    <p class="dt-path" title={location}>
      <bdi dir="ltr">
        <span class="dt-path-dir">{path.slice(0, fileStart)}</span>
        <span class="dt-path-file">{path.slice(fileStart)}</span>
        {line !== null && <span class="dt-path-line">:{line}</span>}
      </bdi>
    </p>
  );
});
