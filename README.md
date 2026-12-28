# Tiksara

Based on [Retouche](https://github.com/damien-schneider/retouche) by Damien Schneider (MIT). Not an official version.

A dev overlay for Vue 3 apps, Nuxt included. It puts a dot on every element whose call site overrides your design system's typography, and on every nested corner that doesn't fit the corner it sits in.

<p align="center">
  <img src=".github/assets/tiksara-inspector.png" alt="A Vue page with numbered orange arrows on its overridden texts. The Tiksara panel on the left inspects the first Heading override: text-5xl 48px replaced by text-6xl 60px, traced from the call site in App.vue to the component's own template" width="100%">
</p>

`<Heading class="text-6xl">` compiles, passes review, and quietly forks the type scale. Tiksara reads the rendered Vue component tree, finds every `class` and `style` that changes the typography of a component you listed, and marks it on the page. Click a dot to see the call site, the component it overrides, and a before/after diff measured in the browser. Then fix the call site, or keep the override.

Building with React? Use [the original Retouche by Damien Schneider](https://github.com/damien-schneider/retouche).

## Requirements

Vue 3 with Vite, or Nuxt on its default Vite builder. Tiksara was tried on Vue 3.5 and Nuxt 4. It reads fields Vue keeps for itself, so another version may need a fix.

## Install

Tiksara is not on npm yet. Build it from a clone with [Bun 1.4.4](https://bun.sh/):

```bash
git clone https://github.com/tutupharirabu/tiksara.git
cd tiksara
bun install
bun run pack
```

Then, in your app:

```bash
npm install -D /path/to/tiksara/packages/tiksara/tiksara.tgz
```

The overlay draws itself with React, in a root of its own, so npm installs React next to it. Your app doesn't use it, and neither reaches your production build when you mount the overlay as shown below.

To have a coding agent do the setup, run `bun run --silent prompt` in the clone and paste what it prints into your agent.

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

Both setups run in [`examples/vue`](examples/vue) and [`examples/nuxt`](examples/nuxt).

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

`components` lists the design-system components to watch, by the name Vue gives them: `Heading.vue` is `Heading`. In Nuxt, a component in a subfolder carries its folder, as in a template: `components/ui/Heading.vue` is `UiHeading`. `allow` lists the overrides you want to keep; the inspector writes these entries for you. Every field, and the dev server's options, are in [docs/configuration.md](docs/configuration.md).

## What it does

- **Typography overrides.** Font size, line height, weight, family, tracking, case, decoration, figures and text color, set by Tailwind classes, CSS Modules, plain CSS, inline `style`, or props the config names. `mt-4` and `w-full` stay silent.
- **Nested corners.** A button in a card's corner whose radius isn't the card's radius minus the gap between them gets flagged, with the radius that would fit.
- **Measured diffs.** `text-5xl 48px → text-6xl 60px`, read from the browser, even when `tailwind-merge` already dropped the component's own class. Hold to compare previews the page without the override.
- **Code trace.** From the call site to the component's template, with a prompt for your agent at each step: use an existing variant, add one, or allow the override.
- **Picker and notes.** Aim at any element, write a note, and copy every note to your agent as markdown.
- **Voice sessions (experimental).** Talk while pointing at the page, and an agent turns it into feedback cards with annotated screenshots. Nothing listens until you press Start recording, and `mountTiksara({ config, voice: false })` takes it off the bar.
- **Dev only.** In development the overlay shows on `localhost`, `*.localhost`, `127.0.0.1` and `[::1]`; on any other dev hostname, pass `anyHost`: `mountTiksara({ config, anyHost: true })`.

Tiksara reports and doesn't judge. Every override on a listed component is shown the same way; you decide whether it's wanted.

What it can't do yet is in [Limits](docs/how-it-works.md#limits).

## Docs

| Doc | Read it to |
| --- | --- |
| [Using the overlay](docs/overlay.md) | Learn the dots, panel, inspector, picker and keyboard shortcuts |
| [Voice sessions](docs/voice.md) | Record feedback by voice, have an agent apply it as you talk, and set up writers and speech-to-text |
| [Configuration](docs/configuration.md) | Look up every config field, dev server option and security header |
| [How it works](docs/how-it-works.md) | See how overrides are detected and measured in Vue, and the limits |
| [Recording on a deployed site](docs/live.md) | See why this feature isn't available for Vue yet |
| [Contributing](CONTRIBUTING.md) | See the commands and find your way around the repository |

## License

[MIT](LICENSE). The original work is copyright Damien Schneider. Bundled third-party code is listed in [THIRD-PARTY-NOTICES.md](packages/tiksara/THIRD-PARTY-NOTICES.md).
