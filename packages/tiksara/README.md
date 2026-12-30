# Tiksara

Based on [Retouche](https://github.com/damien-schneider/retouche) by Damien Schneider (MIT).

A dev overlay for Vue 3 apps, Nuxt included. It puts a dot on every element whose call site overrides your design system's typography, and on every nested corner that doesn't fit the corner it sits in. Click a dot to see the call site, the component it overrides, and a before/after diff measured in the browser.

It also takes notes for your coding agent, and turns what you say while pointing at the page into feedback cards.

```bash
npm install -D tiksara
```

Setup for Vite and Nuxt, configuration and docs are on [GitHub](https://github.com/tutupharirabu/tiksara#readme).

## License

[MIT](LICENSE). The original work is copyright Damien Schneider. Bundled third-party code is listed in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
