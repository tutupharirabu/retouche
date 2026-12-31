# Configuration

## `tiksara.config.ts`

```ts
import { defineConfig } from "tiksara/config";

export default defineConfig({
  components: ["Heading", "Text", "Button"],
  allow: [
    { component: "Text", classes: ["text-muted-foreground"] },
    { component: "Button", properties: ["font-weight"] },
  ],
  props: { textSize: "font-size" },
});
```

An app that writes its text classes straight on HTML elements, without design-system components, needs one line:

```ts
export default defineConfig({ elements: true });
```

`components` and `elements` work together too.

| Field | Purpose |
| --- | --- |
| `components` | Names of the design-system components to watch: the ones that style their own text, and the ones that render those with classes of their own, so what they render is trusted as composition. `Heading.vue` is `Heading`; in Nuxt, `components/ui/Heading.vue` is `UiHeading`. Optional once `elements` is `true` |
| `elements` | `true` also checks plain HTML elements: a `class` or inline `style` that replaces the line height, letter spacing or weight the element's own text token carries, such as `<p class="text-title leading-[1.2]">`. Off by default. Tailwind, CSS Modules, `<style scoped>` and plain CSS all work, and the tokens need no listing: they are read from the page's stylesheets, as described in [Plain elements](how-it-works.md#plain-elements) |
| `allow` | Overrides that are wanted. Each entry takes `classes` (globs on the class name, variants ignored), `properties`, `corners`, or a mix, and an optional `component`; without one it applies to every watched component and plain element. For a plain element, `component` is its tag: `{ component: "p", classes: ["leading-[1.2]"] }`. An override is let through when it matches either list, so `properties` covers classes, inline styles and props alike |
| `allow.*.corners` | `true` keeps the nested corners of the entry's `component` as they are; without a `component`, every nested corner on the page |
| `allow.*.properties` | `font-size`, `font-weight`, `font-family`, `line-height`, `letter-spacing`, `font-style`, `text-transform`, `text-decoration`, `font-variant-numeric`, `font-smoothing`, `text-color` |
| `props` | Props besides `class` and `style` that call sites set type through, in camelCase: `textSize` covers `text-size` in a template. Each maps to the property it sets (`textSize: "font-size"`), to several (`textStyle: ["font-size", "line-height"]`), to `"style"` for a style object read like inline `style`, along with its selectors, media queries and arrays, or to `"condition"` for a style object that applies under the condition the prop is named after (`_hover: "condition"`). A `*` in a name matches any run of characters; a prop named exactly wins over a pattern, and a longer pattern over a shorter one. A prop counts as set unless it is `undefined`, `null`, `false` or empty. Leave out props that pick a variant, such as `size`: those are the component's API |

An invalid config pauses scanning and lists every issue in the panel, misspelled or unknown fields included.

## Dev server

The dev route reads its settings from the options of `tiksara()`, or from `TIKSARA_` variables in the dev server's environment or the app's env files (`.env.local` keeps them out of git).

| Option | Variable | Purpose |
| --- | --- | --- |
| `editor` | `TIKSARA_EDITOR` | Where code opens: `cursor`, `vscode`, `webstorm`, `windsurf` or `zed`. Unset, the one your system opens `.tsx` files with (macOS), else the first of these installed, else `vscode` |
| `allowedHosts` | `TIKSARA_HOSTS` | Dev hostnames the route answers on besides `localhost`, `*.localhost`, `127.0.0.1` and `[::1]`; the variable takes a comma-separated list, and both lists apply. An entry may keep its scheme and port (`https://app.test:3000`); `.example.com` takes a domain and its subdomains, `*.example.com` its subdomains only. No other `*` is read |
| `root` |  | The project the route reads source files from; Vite's root by default |
| `voice` |  | Voice writers and transcription, in [Voice sessions](voice.md#setting-up-writers-and-speech-to-text) |
|  | `TIKSARA_CLAUDE_PATH`, `TIKSARA_CODEX_PATH`, `TIKSARA_MASTRACODE_PATH`, `TIKSARA_OMP_PATH` | The CLI to run when it is installed somewhere Tiksara does not look |

An editor or a host entry the route can't read stops the dev server at startup. A page the route turns away, opened on a hostname it doesn't list or from another machine, shows the reason in the overlay. A page opened through this machine's own network address is let through once that hostname is listed.

With the dev server in a container or on a remote host, the browser is on another machine even at `localhost`: dots and notes still work, but the code view and voice sessions need the dev server on the machine you browse from. Forwarding the dev server's port is not enough, since the page pairs through a second port on `127.0.0.1` that changes with each start.

The route asks npm which release of `tiksara` is the latest at most once an hour, so the panel can offer the update. When npm can't be reached, the panel shows only the version it runs.

After upgrading Tiksara, restart the dev server: until it runs the new version, the overlay says so instead of reading code or saving voice sessions.

## Proxies and security headers

The overlay calls the route at `/api/tiksara` from the app's root:

- A server in front of Vite must let that path through.
- A `Content-Security-Policy` sent in development must allow inline `<style>` elements (no nonce or hash in `style-src`), `blob:` and `data:` images, a connection to `http://127.0.0.1:*` (`connect-src`), where the page pairs with the dev server, and, to listen through a speech-to-text key, a `blob:` audio worklet in `script-src`.
- A `Permissions-Policy` must allow the microphone for voice sessions.

## Overlay options

`mountTiksara()` takes these, and returns a function that takes the overlay off:

| Option | Purpose |
| --- | --- |
| `config` | What `tiksara.config.ts` exports |
| `anyHost` | `true` shows the overlay on dev hostnames besides `localhost`, `*.localhost`, `127.0.0.1` and `[::1]` |
| `voice` | `false` takes voice sessions off the bar |
| `rememberDotVisibility` | `false` shows the dots on every load instead of remembering the switch |
