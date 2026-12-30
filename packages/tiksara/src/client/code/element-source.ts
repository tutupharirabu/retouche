import type { SourceRequest } from "../route/dev-route";

export type CodeSite =
  | { kind: "found"; request: SourceRequest }
  | { kind: "missing" };

export const MISSING_SITE: CodeSite = { kind: "missing" };
