# How it works

## Detecting overrides

The client starts from the containers Vue apps are mounted on and walks their component instances, through fragments, slots, `<Suspense>` and async components. For each instance of a watched component, it sorts the `class` and `style` passed at the call site, and any prop the config's `props` names, by the typography property they set.

An element is credited to the component whose template writes it, slot content included: a `<Text>` a page puts in a card's slot belongs to the page, not to the card. What a watched component's own template writes is the design system's own composition and is not reported.

Components are matched by name. Tiksara takes the component's `name`, then the name Vue's compiler infers for `<script setup>`, then the name of the `.vue` file, which is all a component without a script has. An async component, Nuxt's `Lazy` ones included, is credited to the tag that writes it.

Tailwind classes are grouped by name, variants included, so `md:text-xl` is a font-size override that does not apply at rest.

A `text-*` or `font-*` class Tailwind does not ship, such as a theme's `text-caption` or `font-book`, and any other class are resolved through the page's stylesheets: a class counts when a rule targeting it sets a watched property. Tailwind's `var(--tw-…, fallback)` declarations, which give way to any utility on the same element, do not count, so `text-caption` is a size like `text-lg`, not a size and a line height.

A custom property counts as whatever the stylesheets read it into. When the design system's rule says `font-size: var(--button-font-size)`, setting `--button-font-size` is a font-size override, whether in a call site's `style`, through an arbitrary-property class such as `[--button-font-size:14px]`, or through a class whose rule sets it.

Not reported:

- classes aimed at the icons inside a component, such as `[&_svg]:text-red-500`, which tint icons rather than text;
- empty style values (`undefined`, `null`, booleans, empty strings);
- overrides matching an `allow` entry.

Nested rules, stylesheets loaded through `@import` and the ones the page adopts are read too. Stylesheets from another origin cannot be read.

## Measuring

To measure, Tiksara renders the component again with the overriding props removed, reads its classes and computed styles, and puts the original props back in the same task. It goes through the component's own render, so a class `tailwind-merge` had dropped comes back in the reading. If the parent renders the component meanwhile, its newer props are the ones kept.

The panel measures each row it lists, for the class the override replaced; the inspector measures the override it opens, for the values too.

## Call sites

In development, the Vite plugin has `@vitejs/plugin-vue` mark each tag of your templates with its file, line and column. The mark is a vnode hook that does nothing. Vue keeps these hooks out of a component's props and attributes, so it reaches neither your components nor the DOM. Templates in `node_modules` are left alone, and a production build has no mark.

Overrides are grouped by call site, so a `v-for` is one row however many elements it renders.

A picked element that a library draws is traced to the nearest tag your own templates wrote.

## The dev route and the code view

The dev route reads source files for the code view. It refuses hostnames besides localhost unless `allowedHosts` lists them, cross-origin requests, connections from another machine, files outside the repository, and `node_modules`. It also answers only a page that has paired with the machine running the dev server: the overlay fetches a token from a listener bound to `127.0.0.1`, which no other machine on the network reaches, and sends it with every request.

The route answers only in development, to requests from the app's own origin.

## Rescanning

The page is scanned again every second, so a hot update, a route change or a stylesheet edit shows up within a second. The inspector measures again when a hot update swaps the component or its call site. After an edit to CSS alone, reselect the override to measure its values again.

## Large pages

Dots are rendered only for elements within 600px of the viewport, or of the scroll area that holds them, and a list rendered from one call site is one row. The overlay's cost follows what is on screen rather than the size of the page.

## Scrolling and hover

Dots ride the page's own scroll natively. A scroll area inside the page scrolls on the compositor, ahead of what the overlay can measure. So while one scrolls, the dots, note markers and outlines on elements inside it scale down and fade out, and come back 150ms after it stops, even while another area, such as a streaming chat, keeps scrolling; those elsewhere stay on their text. A dot whose element scrolls out of the area stays in place, hidden, so it does not replay its entrance when the element scrolls back.

A dot, note marker or corner dot holds still while the pointer or focus is on it. Moving onto it ends the page's own hover on the element beneath, and an element that shifts or reflows on hover would otherwise carry the dot out from under the pointer; it catches up once the pointer moves on.

## Voice sessions

How sessions listen, link speech to what you point at, store their data and run the agent is in [Voice sessions](voice.md#how-a-session-works).

## Limits

- **Vue's internals.** The scan and the measuring read fields Vue does not document. They were tried on Vue 3.5 and Nuxt 4.
- **JSX and render functions.** Their overrides are found and measured, but without a line number: only `.vue` templates are marked.
- **`:style` bound to a string.** `:style="'font-size: 20px'"` is not read. A `style` attribute, an object and an array of objects are.
- **Production builds.** The overlay reads what Vue keeps in development only.
- **Recording on a deployed site.** It is [not available for Vue yet](live.md).
