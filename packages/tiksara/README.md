# Tiksara

Based on [Retouche](https://github.com/damien-schneider/retouche) by Damien Schneider (MIT).

A dev overlay for Vue 3 apps, Nuxt included. It puts a dot on every element whose call site overrides your design system's typography, and on every nested corner that doesn't fit the corner it sits in.

<p align="center">
  <img src="https://raw.githubusercontent.com/tutupharirabu/tiksara/main/.github/assets/tiksara-inspector.png" alt="A Vue page with numbered ochre arrows on its overridden texts. The Tiksara panel on the left inspects the first Heading override: text-5xl 48px replaced by text-6xl 60px, traced from the call site in App.vue to the component's own template" width="100%">
</p>

`<Heading class="text-6xl">` compiles, passes review, and quietly forks the type scale. Tiksara reads the rendered Vue component tree, finds every `class` and `style` that changes the typography of a component you listed, and marks it on the page. Click a dot to see the call site, the component it overrides, and a before/after diff measured in the browser. Then fix the call site, or keep the override.

Building with React? Use [the original Retouche by Damien Schneider](https://github.com/damien-schneider/retouche).

## Requirements

Vue 3.5 or later 3.x with Vite, or Nuxt on its default Vite builder. Tiksara was tried on Vue 3.5 and Nuxt 4. It reads fields Vue keeps for itself, so another version may need a fix.

## Install

```bash
npm install -D tiksara
```

The overlay draws itself with the Vue your app already has, in an app of its own. It doesn't reach your production build when you mount it as shown below.

To have a coding agent do the setup, run `npx tiksara@latest prompt` and paste what it prints into your agent.

### From GitHub Packages

The same files are on GitHub Packages as `@tutupharirabu/tiksara`. That registry asks for a [token](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-npm-registry#authenticating-with-a-personal-access-token) with `read:packages`, even for a public package. In your own `~/.npmrc`:

```ini
@tutupharirabu:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=${GITHUB_TOKEN}
```

Install it under the name the setup imports:

```bash
npm install -D tiksara@npm:@tutupharirabu/tiksara
```

## Setup

### Vue with Vite

```ts
// vite.config.ts
import vue from "@vitejs/plugin-vue";
import { tiksara } from "tiksara/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [vue(), tiksara()],
});
```

```ts
// src/main.ts
createApp(App).mount("#app");

if (import.meta.env.DEV) {
  const [{ mountTiksara }, { default: config }] = await Promise.all([
    import("tiksara"),
    import("../tiksara.config"),
  ]);
  mountTiksara({ config });
}
```

### Nuxt

```ts
// nuxt.config.ts
import { tiksara } from "tiksara/vite";

export default defineNuxtConfig({
  vite: { plugins: [tiksara()] },
});
```

```ts
// app/plugins/tiksara.client.ts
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

Both setups run in [`examples/vue`](https://github.com/tutupharirabu/tiksara/tree/main/examples/vue) and [`examples/nuxt`](https://github.com/tutupharirabu/tiksara/tree/main/examples/nuxt).

### Configuration

```ts
// tiksara.config.ts
import { defineConfig } from "tiksara/config";

export default defineConfig({
  components: ["Heading", "Text", "Button"],
  allow: [
    { component: "Text", classes: ["text-muted-foreground"] },
    { component: "Button", properties: ["font-weight"] },
  ],
});
```

`components` lists the design-system components to watch, by the name Vue gives them: `Heading.vue` is `Heading`. In Nuxt, a component in a subfolder carries its folder, as in a template: `components/ui/Heading.vue` is `UiHeading`. `allow` lists the overrides you want to keep; the inspector writes these entries for you. When templates write text classes straight on HTML elements, add `elements: true`; `components` is then optional. Every field, and the dev server's options, are in [docs/configuration.md](https://github.com/tutupharirabu/tiksara/blob/main/docs/configuration.md).

## What it does

- **Typography overrides.** Font size, line height, weight, family, tracking, case, decoration, figures and text color, set by Tailwind classes, CSS Modules, plain CSS, inline `style`, or props the config names. `mt-4` and `w-full` stay silent.
- **Plain elements.** With `elements: true`, `<p class="text-title leading-[1.2]">` is flagged too: a class or style that replaces the line height, letter spacing or weight its text token carries. Tailwind, CSS Modules, scoped styles and plain CSS all work.
- **Nested corners.** A button in a card's corner whose radius isn't the card's radius minus the gap between them gets flagged, with the radius that would fit.
- **Measured diffs.** `text-5xl 48px → text-6xl 60px`, read from the browser, even when `tailwind-merge` already dropped the component's own class. Hold to compare previews the page without the override.
- **Code trace.** From the call site to the component's template, with a prompt for your agent at each step: use an existing variant, add one, or allow the override.
- **Picker and notes.** Aim at any element, write a note, and copy every note to your agent as markdown.
- **Voice sessions (experimental).** Talk while pointing at the page, and an agent turns it into feedback cards with annotated screenshots. Nothing listens until you press Start recording, and `mountTiksara({ config, voice: false })` takes it off the bar.
- **Dev only.** In development the overlay shows on `localhost`, `*.localhost`, `127.0.0.1` and `[::1]`; on any other dev hostname, pass `anyHost`: `mountTiksara({ config, anyHost: true })`.

Tiksara reports and doesn't judge. Every override is shown the same way; you decide whether it's wanted.

What it can't do yet is in [Limits](https://github.com/tutupharirabu/tiksara/blob/main/docs/how-it-works.md#limits).

## Docs

| Doc | Read it to |
| --- | --- |
| [Using the overlay](https://github.com/tutupharirabu/tiksara/blob/main/docs/overlay.md) | Learn the dots, panel, inspector, picker and keyboard shortcuts |
| [Voice sessions](https://github.com/tutupharirabu/tiksara/blob/main/docs/voice.md) | Record feedback by voice, have an agent apply it as you talk, and set up writers and speech-to-text |
| [Configuration](https://github.com/tutupharirabu/tiksara/blob/main/docs/configuration.md) | Look up every config field, dev server option and security header |
| [How it works](https://github.com/tutupharirabu/tiksara/blob/main/docs/how-it-works.md) | See how overrides are detected and measured in Vue, and the limits |
| [Third-party notices](https://github.com/tutupharirabu/tiksara/blob/main/packages/tiksara/THIRD-PARTY-NOTICES.md) | See the licenses of the libraries, icons and font the package bundles |

## Contributing

Bug reports and small fixes are welcome. [CONTRIBUTING.md](https://github.com/tutupharirabu/tiksara/blob/main/CONTRIBUTING.md) has the setup and the conventions, and the [code of conduct](https://github.com/tutupharirabu/tiksara/blob/main/CODE_OF_CONDUCT.md) applies. Report a vulnerability privately, the way [SECURITY.md](https://github.com/tutupharirabu/tiksara/blob/main/SECURITY.md) describes.

## License

[MIT](https://github.com/tutupharirabu/tiksara/blob/main/LICENSE). Based on Retouche, copyright Damien Schneider.
