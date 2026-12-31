Set up Tiksara in this Vue app. Tiksara is a dev-only overlay: it puts a dot on every element where a call site overrides the typography of a design-system component (`<Text class="text-lg font-bold">`, `<Badge :class="$style.loud">`, `<Heading style="font-size: 40px">`). It can do the same for plain HTML elements that override their own text token (`<p class="text-title leading-[1.2]">`). It also dots every nested corner that doesn't follow the curve of the container it sits in. Clicking a dot shows which properties the override changes, what it replaced, and the code behind it. Tiksara does not judge: the developer decides, override by override, whether to fix the call site or allow it.

Work through these steps in order. Stop and tell me if a precondition fails instead of working around it.

## 1. Check the stack

- Vue 3.5 or a later 3.x is required. An older Vue, or another UI framework: stop and tell me.
- Supported setups: Vite with `@vitejs/plugin-vue`, or Nuxt on its default Vite builder. Anything else, Nuxt with the webpack or Rspack builder included: stop and tell me.
- In a monorepo, work in the app that runs the dev server. If several apps could be meant, ask which.
- Any styling approach that ends in classes or inline styles works: Tailwind, CSS Modules, `<style scoped>`, plain CSS or Sass. Note which ones this app uses.
- Tiksara reads the `class` and `style` a call site passes, including the CSS custom properties the design system's stylesheets read into typography (`:style="{ '--button-font-size': '14px' }"`, `[--button-font-size:14px]`). It reads other props once the config names them (step 4), such as `text-size="lg"`. Note which ones call sites change typography through. A `:style` bound to a string is not read, and components written in JSX or render functions show no line number: name any you notice in your report.

## 2. Install

Add Tiksara as a dev dependency with the project's own package manager:

```
{{TIKSARA_PACKAGE}}
```

For example `bun add -d {{TIKSARA_PACKAGE}}`, `pnpm add -D {{TIKSARA_PACKAGE}}` or `npm install -D {{TIKSARA_PACKAGE}}`.

The overlay draws itself with the app's own Vue, in an app of its own: there is no other framework to install.

## 3. Find the design system

The design system is the set of components the app builds its screens from. It can be a local folder (`components/ui`), a workspace package, a package installed from npm, or several of these; local components that wrap library ones belong to it.

Find where it decides typography, whatever the styling approach:

- Tailwind: utilities in the templates and variants (cva, `cn(...)`, `twMerge(...)`) and the theme (`@theme` in CSS or `tailwind.config`).
- CSS Modules, `<style scoped>`, plain CSS, Sass: the rules that set typography, whether they target classes or the components' data attributes (`[data-slot="title"]`).
- Tokens: CSS custom properties or a theme object that names sizes, weights and families.

Then list the components to watch. A design-system component belongs on the list when either holds:

- It styles its own text: its definition sets any of these properties, by class, variant, stylesheet or CSS that targets it: {{PROPERTIES}}. Typically `Text`, `Heading`, `Button`, `Badge`, `Label`, `Link`.
- It renders a component on the list and passes it classes or styles: a `MarkdownTitle` that renders `<Heading class="text-2xl">`, a `SidebarTrigger` that renders `<Button>`. Tiksara trusts what a listed component writes, so a component like this left off the list shows its own template as an override wherever it appears.

Leave out the ones that do neither, such as providers and layout primitives (`Stack`, `Box`, `Grid`): Tiksara checks typography, not spacing. For a design system installed as a package, start from the components the app uses from it and read the package's files in `node_modules` to sort them.

Then check whether templates also write text tokens straight on HTML elements, such as `<p class="text-title">`. A text token is a class that sets a `font-size` together with a `line-height`, `letter-spacing` or `font-weight`: a Tailwind `text-*` utility whose theme entry carries them (Tailwind's own `text-lg` does), or a class in a CSS Module, a `<style scoped>` block or a plain stylesheet.

When they do, set `elements: true` in step 4: next to `components` when the app has both, in place of it when the app has no design-system components. If the app has no such components and templates write no text tokens either, stop and tell me: there is nothing for Tiksara to watch.

Write each name as Vue knows it:

- the component's `name` when it sets one, through `defineOptions({ name })` or the options API;
- otherwise the name of its file, without `.vue`: `Heading.vue` is `Heading`;
- in Nuxt, an auto-imported component in a subfolder carries its folder: `components/ui/Heading.vue` is `UiHeading`. Leave the `Lazy` prefix out.

A component without any of these cannot be watched: leave it out and name it in your report. Names are matched across the whole page, so a component from another library with the same name is watched too: name any you notice in your report.

Nothing else needs describing. At a call site, Tiksara reads Tailwind utilities by name and any other class through the page's own stylesheets, the theme's custom tokens included: `text-caption` counts as a size because the CSS Tailwind generates for it sets `font-size`. Inline `style` is read by property. Stylesheets served from another origin cannot be read.

## 4. Write `tiksara.config.ts`

Copy `node_modules/tiksara/templates/tiksara.config.ts` to the project root, next to `package.json`, and tailor it:

- `components`: the list from step 3. Remove the field when the list is empty and `elements` is on.
- `elements`: `true` when step 3 calls for it; otherwise leave it out.
- `allow`: leave it out. The developer reviews each override in the overlay, and when one is intended the overlay copies the exact entry to add. Only add an entry now when the design system's own code or docs say a component is meant to take that override, and name the source in your report.
- `props`: only when call sites change typography through props other than `class` and `style` (step 1). Write the names in camelCase. Map each prop to the property it sets (`textSize: "font-size"`), to several (`textStyle: ["font-size", "line-height"]`), or to `"style"` for a prop that takes a style object. Leave out props that pick one of the component's own variants, such as `size` or `variant`: those are its API, not overrides.

An `allow` entry is `{ component?: "Text", classes?: ["text-muted-*"], properties?: ["text-color"], corners?: true }`: `classes` are globs on the class name (variants such as `md:` or `hover:` are ignored), `properties` lets any override of those properties through, by class, inline style or prop, `corners: true` keeps the component's nested corners as they are, and without `component` the entry applies to every watched component and plain element. For a plain element, `component` is its tag, such as `"p"`. An override is let through when it matches either list.

## 5. Wire it up

**Vue with Vite**

- `vite.config.ts`: `import { tiksara } from "tiksara/vite";` (a named export) and add `tiksara()` to `plugins`, next to `vue()`.
- The client entry (`src/main.ts`), after the app is mounted:

  ```ts
  if (import.meta.env.DEV) {
    const [{ mountTiksara }, { default: config }] = await Promise.all([
      import("tiksara"),
      import("../tiksara.config"),
    ]);
    mountTiksara({ config });
  }
  ```

- An app with several entries, one per HTML page or window, needs it in every entry whose screens should be checked.

**Nuxt**

- `nuxt.config.ts`: `import { tiksara } from "tiksara/vite";` and add `tiksara()` to `vite.plugins`.
- Create `plugins/tiksara.client.ts`, under `app/` when the app uses Nuxt 4's folders:

  ```ts
  export default defineNuxtPlugin((nuxtApp) => {
    if (import.meta.dev) {
      nuxtApp.hook("app:mounted", async () => {
        const [{ mountTiksara }, { default: config }] = await Promise.all([
          import("tiksara"),
          import("~~/tiksara.config"),
        ]);
        mountTiksara({ config });
      });
    }
  });
  ```

Keep the imports dynamic and inside the development check: that keeps the overlay out of the production build.

## 6. Check the dev setup

The overlay talks to its dev route at `/api/tiksara` on the app's own origin: the code behind each override, the config entries it writes and voice sessions all go through it. Read the app's config for anything that stands between the two, and change it for development only:

- **Hostname.** The route answers on `localhost`, `*.localhost`, `127.0.0.1` and `[::1]`, and only to a browser on the machine running the dev server. If the developer opens the dev server under another name (a domain mapped in `/etc/hosts`, the machine's LAN address, a tunnel host: look at `server.host` and `server.allowedHosts` in the Vite config, `devServer.host` in the Nuxt config, the dev script and the README), add each name, comma-separated, to `TIKSARA_HOSTS` in the app's `.env.local`, or to the `allowedHosts` option when the whole team uses it: `tiksara({ allowedHosts: [...] })`. `.example.com` covers a domain and its subdomains, `*.example.com` its subdomains. The overlay hides on those names too: pass `anyHost: true` to `mountTiksara` so it shows there. A dev server inside a container or a virtual machine, or on a remote host: stop and tell me, since the page pairs with it through `127.0.0.1` on the machine running it.
- **Requests in front of the route.** Vite runs Tiksara's middleware before its own `server.proxy`, so a proxied `/api` is fine; when the app's own server sits in front of Vite (Vite in middleware mode under Express, Hono, Fastify…), it must hand `/api/tiksara` to `vite.middlewares` before its own routes.
- **Security headers in development.** A `Content-Security-Policy` or `Permissions-Policy` sent in development (a `<meta http-equiv>` tag, Vite's `server.headers`, a Nuxt security module or route rules, the app's own server) must let the overlay run. Its styles are `<style>` elements: `style-src 'unsafe-inline'`, and since browsers ignore `'unsafe-inline'` next to a nonce or hash, leave those out of `style-src` in development. The overlay pairs with the dev server through `http://127.0.0.1` on a port the server picks (`connect-src http://127.0.0.1:*`). Screenshots are `blob:` and `data:` images (`img-src`). Listening through a speech-to-text key loads an audio worklet from a `blob:` URL (`script-src`). Voice sessions need the microphone (`microphone=(self)`). Leave production headers as they are.
- **Editor.** Code opens in the editor the system opens `.tsx` files with (macOS), else the first one installed of `cursor`, `vscode`, `webstorm`, `windsurf` and `zed`. When you know the developer works in another of those, name it in `TIKSARA_EDITOR` in the app's `.env.local`.
- Before writing to `.env.local`, check that git ignores it, and add it to `.gitignore` when it doesn't.
- **Voice sessions** are experimental and offered unless `mountTiksara` gets `voice: false`. Leave the option out unless the developer wants them gone. They turn what the developer says while pointing at the page into feedback through their own Claude Code, Codex, Mastra Code or Oh My Pi CLI, whichever is installed and signed in; Tiksara runs it in the background. Sessions are saved in the user's data folder, outside the repo. A Groq, Mistral or OpenAI speech-to-text key is added from the voice start screen, or picked up from `GROQ_API_KEY`, `MISTRAL_API_KEY` or `OPENAI_API_KEY` in the environment or the app's `.env` files, and kept outside the repo. Other writers, ACP agents or OpenAI-compatible endpoints, and any other transcriber go in the `voice` option of `tiksara()`, typed in the package; add them only when the developer asks, and never write a key into a file. None is required for the rest of Tiksara.

## 7. Verify

- Run the project's typecheck, such as `vue-tsc --noEmit` or `nuxt typecheck`, when it has one.
- Start the dev server and open the app. Dots should appear on overridden elements, and the Tiksara bar should show a count rather than "Config error".
- Open a few overrides in the panel. Their code should show under Call site and Component, or under Template for a plain element; when the panel asks to add `tiksara()` instead, the browser does not reach `/api/tiksara`: go back to step 6. Each call site should be a line written where the app uses the design system. When it sits inside the design system itself, the component whose code it is belongs on the list from step 3: add it and look again rather than allowing the override.
- Open the browser console: nothing should report a blocked Tiksara request, style, image or worklet.
- Build the app for production and check that the output mentions neither `mountTiksara` nor `data-tiksara`.
- Report back: where the design system lives and the styling approaches found, the components watched, the ones left out and why, any `allow` entries and where they come from, how many overrides the first page shows, what you changed in the dev setup and why (hostnames, development headers, editor), and, when voice sessions were turned on, which of Claude Code, Codex, Mastra Code and Oh My Pi they can use.
