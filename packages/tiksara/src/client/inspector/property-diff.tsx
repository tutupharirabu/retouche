import { type PropertyChange, widthsText } from "../../rules/class-diff";
import type { WatchedGroup } from "../../rules/class-groups";
import {
  type ComputedReading,
  type OverrideMeasurement,
  readingOf,
} from "../overrides/strip/strip-override";
import { PROPERTY_NAMES, PropertyIcon } from "../shell/property-icons";
import { view } from "../view/view";

const QUOTES = /^["']|["']$/g;

interface ValueProps {
  group: WatchedGroup;
  isAdded: boolean;
  value: string;
}

export const Value = view<ValueProps>(
  "Value",
  { group: null, isAdded: null, value: null },
  (props) => () => {
    const { group, isAdded, value } = props;
    const shown =
      group === "font-family"
        ? (value.split(",")[0] ?? value).trim().replaceAll(QUOTES, "")
        : value;
    return (
      <span
        class="dt-value"
        data-change={isAdded ? "added" : undefined}
        title={shown === value ? undefined : value}
      >
        {shown}
      </span>
    );
  }
);

interface TokensProps {
  change: "added" | "removed";
  tokens: string[];
}

const Tokens = view<TokensProps>(
  "Tokens",
  { change: null, tokens: null },
  (props) => () => {
    const { change, tokens } = props;
    return tokens.map((token) => (
      <code class="dt-token" data-change={change} key={token}>
        {token}
      </code>
    ));
  }
);

interface ComponentSideProps {
  change: PropertyChange;
  isMeasured: boolean;
}

const ComponentSide = view<ComponentSideProps>(
  "ComponentSide",
  { change: null, isMeasured: null },
  (props) => () => {
    const { change, isMeasured } = props;
    if (change.removed.length > 0) {
      return <Tokens change="removed" tokens={change.removed} />;
    }
    return (
      <span class="dt-value">{isMeasured ? "inherited" : "not measured"}</span>
    );
  }
);

interface DiffRowProps {
  change: PropertyChange;
  isMeasured: boolean;
  reading: Pick<ComputedReading, "after" | "before"> | null;
}

const DiffRow = view<DiffRowProps>(
  "DiffRow",
  { change: null, isMeasured: null, reading: null },
  (props) => () => {
    const { change, isMeasured, reading } = props;
    const before = reading?.before ?? "";
    const after = reading?.after ?? "";
    const isUnchanged =
      reading !== null &&
      reading.before !== null &&
      reading.before === reading.after;
    const widths = widthsText(change);
    return (
      <li class="dt-diff-row">
        <span class="dt-diff-group">
          <PropertyIcon group={change.group} />
          {PROPERTY_NAMES[change.group]}
        </span>
        <span class="dt-diff-sides">
          <span class="dt-diff-side">
            <ComponentSide change={change} isMeasured={isMeasured} />
            {before !== "" && (
              <Value group={change.group} isAdded={false} value={before} />
            )}
          </span>
          <span class="dt-diff-side">
            <span aria-hidden="true" class="dt-diff-arrow">
              →
            </span>
            <Tokens change="added" tokens={change.added} />
            {after !== "" && (
              <Value group={change.group} isAdded value={after} />
            )}
          </span>
          {widths !== null && <span class="dt-diff-note">{widths}</span>}
          {isUnchanged && <span class="dt-diff-note">no visible change</span>}
        </span>
      </li>
    );
  }
);

interface PropertyDiffProps {
  changes: PropertyChange[];
  measurement: OverrideMeasurement | null;
}

export const PropertyDiff = view<PropertyDiffProps>(
  "PropertyDiff",
  { changes: null, measurement: null },
  (props) => () => {
    const { changes, measurement } = props;
    return (
      <ul aria-label="Overridden properties" class="dt-diff">
        {changes.map((change) => (
          <DiffRow
            change={change}
            isMeasured={Boolean(measurement?.beforeClasses)}
            key={[change.group, ...change.removed, ...change.added].join(" ")}
            reading={readingOf(change, measurement)}
          />
        ))}
      </ul>
    );
  }
);
