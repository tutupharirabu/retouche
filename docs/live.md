# Recording on a deployed site

This feature isn't available for Vue yet.

In the original project, a team records changes on the production site and a coding agent gets the source line of what they pointed at. Its code is still in this repository, but two parts are missing for Vue:

- **A way to show it.** `tiksara/live` exports a React component, and nothing mounts it on a Vue page.
- **Source stamps.** `tiksaraStamps()` from `tiksara/vite` marks elements written in JSX or TSX. It skips `.vue` templates, so a recording could not name their file and line.

For React apps, see [Damien Schneider's documentation of the original](https://github.com/damien-schneider/retouche/blob/main/docs/live.md).
