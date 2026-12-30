# Contributing

## Requirements

- [Bun 1.4.4](https://bun.sh/), the version pinned in `package.json`.
- [Node.js](https://nodejs.org/) 24.15 or later, the major CI uses. It runs the build and the tests; three tests fail on Node 22. The package itself runs on Node 20.9 or later.

## Setup

```bash
bun install
bun run dev
```

`bun run dev` rebuilds the package on every change. To see it on a page, run an example against the packed tarball:

```bash
bun run pack
cd examples/vue # or examples/nuxt
npm install
npm run dev
```

npm keeps the tarball it installed. After another `bun run pack`, delete `node_modules/tiksara`, `node_modules/.vite` and `package-lock.json` in the example, then install again.

## Commands

| Command | Purpose |
| --- | --- |
| `bun run dev` | Build the package, then rebuild it on every change |
| `bun run build` | Build `packages/tiksara/dist` |
| `bun run pack` | Build and pack `packages/tiksara/tiksara.tgz` |
| `bun run check:package` | Install that tarball in an app outside the workspace with the oldest Vue and Vite it accepts, import every entry in Node, run the CLI, and compare the bundled code with `licenses/THIRD-PARTY-NOTICES.md` |
| `bun run prompt` | Pack, then print the setup prompt installing that tarball |
| `bun run test` | Run the package's Vitest suite in jsdom |
| `bun run typecheck` | Type-check the root config files and every workspace |
| `bun run check` | Lint with oxlint, check formatting with oxfmt, then check folder sizes, file names and the package manifest |
| `bun run fix` | Apply oxlint fixes, then format with oxfmt |

## Branches

The repository follows gitflow.

| Branch | Starts from | Merges into | Holds |
| --- | --- | --- | --- |
| `main` |  |  | What was released, each release tagged `vX.Y.Z` |
| `development` | `main` |  | Finished work waiting for the next release |
| `feature/<name>` | `development` | `development` | One change: a feature, a fix, docs |
| `release/<version>` | `development` | `main`, then `development` | The version bump and last fixes before a release |
| `hotfix/<version>` | `main` | `main`, then `development` | An urgent fix to what was released |

Start a change:

```bash
git switch development
git pull
git switch -c feature/<name>
```

To release, open `release/<version>` from `development`, set the version in `packages/tiksara/package.json` and `bun.lock`, and open a pull request to `main`. Once it is merged, tag the merge commit `v<version>`, then open a pull request from the release branch to `development`. A hotfix ends the same way.

Pushing the tag runs [`publish.yml`](.github/workflows/publish.yml), which tests and packs the tagged commit and publishes it to npm, then to GitHub Packages as `@tutupharirabu/tiksara`. npm trusts that workflow by its file name, so there is no token to store, and renaming the file means setting up the trusted publisher again. A version can be published only once: to fix a release, make another.

## Pull requests

Open pull requests against `development`; only `release/*` and `hotfix/*` branches go to `main`. Merge them with a merge commit, so `main` and `development` keep a shared history.

`main` and `development` are protected: changes go through a pull request, and it merges once the `verify` and `windows` checks pass. Force pushes to either and deleting them are blocked.

CI runs `bun run check:package` on Node 20.9, the oldest version the package supports. It does not run the examples.

Never commit an npm token or a repository `.npmrc`.

## Repository layout

| Path | Responsibility |
| --- | --- |
| `packages/tiksara/src/rules` | Config schema, class and style grouping, allow matching, override detection, property diff, corner fit |
| `packages/tiksara/src/client/vue` | The Vue component tree: the scan, the source places read from it, override stripping |
| `packages/tiksara/src/client/overrides` | The overrides on the page: when to scan again, call-site grouping, and measuring one by taking it off |
| `packages/tiksara/src/client/view` | How the overlay writes its Vue components in TSX: `view`, and the composables that follow a render or a store |
| `packages/tiksara/src/client/dots` | Dot placement in document space, viewport windowing, the dots, the element outline |
| `packages/tiksara/src/client/surface` | The one surface that is the bar, the panel or the narrow-screen sheet: dock geometry, pin, toolbar, the resize handle on the seam, and in `gestures/` snap drag, resize and the sheet's handle |
| `packages/tiksara/src/client/panel` | Panel head and stepper, property lenses, overrides list, config issues |
| `packages/tiksara/src/client/inspector` | Property diff, hold to compare, code trace, fix and allow prompts |
| `packages/tiksara/src/client/picker` | Pick mode: the capture layer, keyboard aiming, drag-to-pick by area, the picked element's typography and code trace, the note card, markers, tray and the markdown copied for agents |
| `packages/tiksara/src/client/corners` | Nested corner fit: the painted pairs measured near the viewport, their dots, rows, inspector block and prompts |
| `packages/tiksara/src/client/voice` | Voice sessions: the recorder, speech, pointing and screenshots in `record/`, the session kept in sync with the dev route and the agent runs in `session/`, the panel view in `view/` with past sessions in `view/history/`, the cards and annotated screenshots in `feedback/`, the outline on the page in `page/`, in `follow/` the prompt that hands the session to your coding agent and what it reported on each card, and in `edits/` edit mode: the agent that edits, its live steps, approvals and Stop on the card |
| `packages/tiksara/src/client/stylesheets` | Typography properties the page's stylesheets give each class |
| `packages/tiksara/src/client/code` | Source excerpt with marked classes, edge expanders that reveal the rest of the file on their side, editor links |
| `packages/tiksara/src/client/route` | Dev route client and its availability state |
| `packages/tiksara/src/client/shell` | Shadow-DOM portal, popovers and tooltips in `floating/`, icons, hover targets, stored preferences, widget events |
| `packages/tiksara/src/client/motion` | How overlay parts enter, leave and morph |
| `packages/tiksara/src/client/release` | The notice that a newer version is on npm |
| `packages/tiksara/src/client/theme` | The app's light or dark theme read from the page, the choice that overrides it, and its switch; the overlay's own typeface, Instrument Sans in `fonts/`, inlined into the build and registered as `Tiksara Sans` |
| `packages/tiksara/src/client/styles` | Overlay CSS as strings, injected into the shadow root |
| `packages/tiksara/src/server` | Dev route handler, in `source/` the source reader, in `editor/` the choice and opening of the editor, in `guard/` the checks on who may call the route, in `adapters/` the Vite plugin and the marks it adds to Vue templates, and in `voice/` the voice sessions kept in the user's data folder and their history route, the writers behind one backend (the Claude Code, Codex and Mastra Code CLIs, ACP agents and OpenAI-compatible endpoints), the speech-to-text keys, in `voice/follow/` the feed `tiksara next` and `tiksara mcp` serve to a following agent, and in `voice/apply/` edit mode: `tiksara apply` running the agent on each card, the permissions it passes to the page, and the route that starts, streams and stops it |
| `packages/tiksara/src/vue` | `mountTiksara`, the package's main entry |
| `packages/tiksara/src/protocol.ts` | The client and server wire contract |
| `packages/tiksara/src/voice`, `src/host` and `src/source` | Pure code that both the client and the server import |
| `packages/tiksara/PROMPT.md` | The setup prompt handed to agents |
| `packages/tiksara/templates` | Starter config |
| `examples` | A Vite app and a Nuxt app that install the packed tarball |
