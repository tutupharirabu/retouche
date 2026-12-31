import { computed, type ComputedRef } from "vue";

import {
  type TiksaraConfig,
  tiksaraConfigSchema,
} from "../rules/define-config";
import { compileConfig } from "../rules/find-overrides";
import type { LayerProps } from "./layer";
import type { ScanOptions } from "./overrides/scan-overrides";
import type { ConfigIssue } from "./panel/config-issues";

export interface LayerConfig {
  config: TiksaraConfig | null;
  issues: ConfigIssue[];
  scan: ScanOptions | null;
}

function prepare(props: LayerProps): LayerConfig {
  const parsed = tiksaraConfigSchema.safeParse(props.config);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((issue) => ({
      message: issue.message,
      path: issue.path.join("."),
    }));
    return { config: null, issues, scan: null };
  }
  const config = parsed.data;
  const components = config.components ?? [];
  const scan = { components, config: compileConfig(config) };
  return { config, issues: [], scan };
}

export function useLayerConfig(
  props: () => LayerProps
): ComputedRef<LayerConfig> {
  return computed(() => prepare(props()));
}
