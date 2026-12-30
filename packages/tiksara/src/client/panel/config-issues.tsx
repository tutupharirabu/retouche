import { view } from "../view/view";

export interface ConfigIssue {
  message: string;
  path: string;
}

export const ConfigIssues = view<{ issues: ConfigIssue[] }>(
  "ConfigIssues",
  { issues: null },
  (props) => () => (
    <section aria-label="Config issues" class="dt-card">
      <h3 class="dt-card-title">tiksara.config is invalid</h3>
      <ul class="dt-issues">
        {props.issues.map((issue) => (
          <li key={`${issue.path}:${issue.message}`}>
            <code>{issue.path === "" ? "config" : issue.path}</code>{" "}
            {issue.message}
          </li>
        ))}
      </ul>
    </section>
  )
);
