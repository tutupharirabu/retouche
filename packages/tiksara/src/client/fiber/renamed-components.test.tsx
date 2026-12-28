import { cleanup, render } from "@testing-library/react";
import { forwardRef, memo } from "react";
import { afterEach, describe, expect, it } from "vitest";

import { compileConfig } from "../../rules/find-overrides";
import { scanOverrides } from "./scan-overrides";

afterEach(cleanup);

const Field = memo(
  forwardRef<HTMLElement, { className?: string }>(function Field(
    { className },
    ref
  ) {
    return (
      <span className={className} ref={ref}>
        Email
      </span>
    );
  })
);
Field.displayName = "Field";

const Price = memo(
  function Price({ className }: { className?: string }) {
    return <span className={className}>Free</span>;
  },
  (before, after) => before.className === after.className
);

function FieldGroup() {
  return <Field className="text-xs" />;
}

describe("components memo gives a wrapper of their own", () => {
  const components = ["Field", "Price", "FieldGroup"];
  const wrapped = { components, config: compileConfig({ components }) };

  it("reports a memoized forwardRef and a memo with its own compare once, with their call sites", () => {
    render(
      <main>
        <Field className="text-lg" />
        <Price className="font-bold" />
      </main>
    );
    const found = scanOverrides(wrapped);

    expect(found.map(({ component }) => component)).toStrictEqual([
      "Field",
      "Price",
    ]);
    expect(found.map(({ site }) => site)).toStrictEqual([
      expect.stringContaining("renamed-components.test.tsx"),
      expect.stringContaining("renamed-components.test.tsx"),
    ]);
  });

  it("trusts one the design system composes itself", () => {
    render(<FieldGroup />);
    expect(scanOverrides(wrapped)).toStrictEqual([]);
  });
});
