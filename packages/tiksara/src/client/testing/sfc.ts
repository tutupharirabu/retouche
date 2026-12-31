import { compile, type ComponentOptions } from "vue";

import { markVueSite } from "../../server/adapters/vue-templates";

/** A component as the build leaves it: compiled from a template, every tag marked with its place. */
export function sfc(
  name: string,
  template: string,
  rest: ComponentOptions = {}
): ComponentOptions {
  return {
    name,
    render: compile(template, {
      filename: `/app/${name}.vue`,
      nodeTransforms: [markVueSite],
    }),
    ...rest,
  };
}

/** The CSS Tailwind 4 generates for the classes these tests use. `md` starts at 810px, `lg` at 1200px. */
export const TOKEN_CSS = `
@layer theme { :root { --text-title: 20px } }
@layer utilities {
  :is(.\\*\\:leading-9 > *) { --tw-leading: 36px; line-height: 36px }
  .text-caption { font-size: 12px; line-height: var(--tw-leading, 1.3) }
  .text-plain { font-size: 16px }
  .text-small { font-size: 14px; line-height: var(--tw-leading, 1.4) }
  .text-title { font-size: 20px; line-height: var(--tw-leading, 1.3); letter-spacing: var(--tw-tracking, -0.02em); font-weight: var(--tw-font-weight, 500) }
  .text-ui { font-size: 16px; line-height: var(--tw-leading, 1.5) }
  .leading-\\[1\\.2\\] { --tw-leading: 1.2; line-height: 1.2 }
  .leading-\\[1\\.3\\] { --tw-leading: 1.3; line-height: 1.3 }
  .font-medium { --tw-font-weight: 500; font-weight: 500 }
  .text-ink-white { color: white }
  .hover\\:leading-\\[1\\.3\\] { &:hover { @media (hover: hover) { --tw-leading: 1.3; line-height: 1.3 } } }
  .md\\:text-caption { @media (width >= 810px) { font-size: 12px; line-height: var(--tw-leading, 1.3) } }
  .md\\:text-title { @media (width >= 810px) { font-size: 20px; line-height: var(--tw-leading, 1.3); letter-spacing: var(--tw-tracking, -0.02em); font-weight: var(--tw-font-weight, 500) } }
  .md\\:tracking-normal { @media (width >= 810px) { --tw-tracking: 0em; letter-spacing: 0em } }
  .lg\\:leading-\\[1\\.2\\] { @media (width >= 1200px) { --tw-leading: 1.2; line-height: 1.2 } }
}
`;
