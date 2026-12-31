# Tiksara design system

Status: **ACTIVE**, describes the overlay code as of 2026-12-30.

Source of truth: `packages/tiksara/src/theme.ts` (`themeTokens()`, light and dark custom properties), plus the component CSS written as strings in `packages/tiksara/src/client/styles/*-styles.ts` and `packages/tiksara/src/client/voice/**/*-styles.ts`. `tokens.json` beside this file mirrors `theme.ts`. If code and this file disagree, fix one of them in the same change.

Scope: the development overlay only (bar, panel, sheet, dots, inspector, corners, picker, notes, voice sessions). The example apps in `examples/` have their own styles and are not part of this system.

## 1. Look

**Warm neutral workbench.** Off-white canvas and charcoal night, warm translucent tints, one graphite action, ochre for what needs attention, and green for what a fix resolved. Depth comes from tone and soft shadow, never outlines. Both themes are complete; the overlay follows the page's theme and lets the developer override it.

1. **The page stays the subject.** The overlay lives in a shadow root and floats over the app with translucent glass and soft shadows. Nothing paints a border around the page; surfaces sit on it.
2. **One action, one accent.** A primary button is graphite (`--rt-primary`). Ochre (`--rt-accent*`) marks overrides, the current selection, focus rings and the voice orb; green (`--rt-added`) marks resolved states, successful copies and clean counts. Error uses `--rt-error*`.
3. **One surface morphs.** The small bar grows into the panel and snaps to a corner or an edge. At 720px and up it can pin beside the page, curving the page into the seam. Below 720px it becomes a sheet across the top or bottom edge.
4. **Type is one family, never monospace.** Tiksara Sans (Instrument Sans, bundled) speaks for code, keys, numbers and prose alike. Shape and weight carry the hierarchy.
5. **Depth is tonal.** The ground (`--rt-canvas`) sits lowest, raised objects use `--rt-bg`, and wells (`--rt-card`, `--rt-bg-pressed`) sit one step below what holds them.
6. **Motion explains state.** The bar morphs into the panel, a tab knob glides, dots draw in and leave, words stream in while voice listens. Reduced motion removes the movement and keeps the feedback.

### Font

Instrument Sans (variable, weights 400–700, Latin subset), under the SIL Open Font License 1.1, is bundled into the build and registered as **Tiksara Sans** on `document.fonts` by `registerOverlayFont()` in `client/theme/overlay-font.ts`. The family name belongs to the overlay, so the host page keeps its fonts. A shadow root cannot declare `@font-face`; keep the registration where it is.

## 2. Color

Tokens are `--rt-*` in `theme.ts`. Components never hardcode new colors; they use the semantic tokens below and translucent tints so one value reads on both the ground and a raised surface.

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--rt-canvas` | `#f5f5f2` | `#1c1d19` | Ground behind pinned seam and cards |
| `--rt-bg` | `#ffffff` | `#262722` | Raised surface, popovers, panel |
| `--rt-bg-subtle` | `rgb(100 88 30 / 4.5%)` | `rgb(249 249 225 / 4%)` | Quiet fill, context field |
| `--rt-bg-hover` | `rgb(100 88 30 / 7.5%)` | `rgb(249 249 225 / 7%)` | Hover and tonal button fill |
| `--rt-bg-pressed` | `rgb(100 88 30 / 12%)` | `rgb(249 249 225 / 10%)` | Pressed and selected tonal fill |
| `--rt-selected` | `rgb(100 88 30 / 12%)` | `rgb(249 249 225 / 10%)` | Active tonal row |
| `--rt-card` | `rgb(100 88 30 / 7%)` | `rgb(249 249 225 / 4.5%)` | Wells, diff rows, cards, note code |
| `--rt-border` | `rgb(100 88 30 / 13%)` | `rgb(249 249 225 / 9%)` | Dividers, scrollbar, subtle edges |
| `--rt-text` | `#2c2d27` | `#edece3` | Primary text, icons |
| `--rt-text-title` | `#3c3c30` | `#f9f9e1` | Headings |
| `--rt-text-muted` | `#62635b` | `#a9aaa0` | Secondary text, metadata |
| `--rt-text-faint` | `#6e6f67` | `#939489` | Hints, placeholders, timestamps, tertiary |
| `--rt-text-ghost` | `#a3a49c` | `#6b6c63` | Decorative grips and sheet handle only; not text |
| `--rt-primary` | `#3c3c30` | `#f2f1de` | Primary action fill, selected lens, switch on |
| `--rt-primary-hover` | `#2c2d27` | `#f9f9e1` | Primary hover |
| `--rt-primary-text` | `#f9f9e1` | `#2c2d27` | Text on primary |
| `--rt-accent` | `#8c6a1c` | `#d2ae66` | Ochre: override dots, arrows, progress, live orb glow |
| `--rt-accent-ink` | `#7a5c17` | `#ddbb76` | Ochre text, focus ring, links, corner highlight |
| `--rt-accent-solid` | `#8c6a1c` | `#d2ae66` | Count badge, pressed toggle |
| `--rt-accent-text` | `#f9f9e1` | `#2c2d27` | Text on accent solid |
| `--rt-error` | `#a8432f` | `#e5937d` | Error fill, recording dot, invalid border |
| `--rt-error-ink` | `#93392a` | `#efa996` | Error text and destructive hover |
| `--rt-added` | `#59724b` | `#a7bc93` | Resolved outline, added values, clean count, success |
| `--rt-syntax-keyword` | `#9b3f57` | `#e4a0ae` | Code keyword |
| `--rt-syntax-string` | `#4f6b3f` | `#b6ca9c` | Code string |
| `--rt-syntax-type` | `#6a5596` | `#c2b1e6` | Code class/entity |
| `--rt-tooltip` | `#2c2d27` | `#42433b` | Tooltip and dot chip background |
| `--rt-tooltip-text` | `#f9f9e1` | `#f9f9e1` | Tooltip text |
| `--rt-tooltip-muted` | `#b5b6ad` | `#b5b6ad` | Dot chip secondary text |
| `--rt-dock` | `#ffffff` | `#2e2f29` | Voice composer dock |
| `--rt-dock-edge` | `rgb(44 45 39 / 9%)` | `transparent` | Dock hairline gradient |
| `--rt-tab` | `#ffffff` | `#3d3e37` | Raised tab knob, primary/floating copy pill |
| `--rt-glass` | `rgb(255 255 255 / 92%)` | `rgb(38 39 34 / 92%)` | Glass surface behind blur |
| `--rt-glass-highlight` | `rgb(255 255 255 / 90%)` | `rgb(249 249 225 / 8%)` | Top inner highlight |
| `--rt-glass-rim` | `rgb(255 255 255 / 60%)` | `rgb(249 249 225 / 6%)` | Inner hairline |
| `--rt-glass-stroke` | `rgb(44 45 39 / 9%)` | `rgb(0 0 0 / 55%)` | Outer hairline |

Elevation and surface tokens:

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--rt-card-ring` | `0 0 0 0 transparent` | same | Ring around well cards (pinned overrides with `--rt-shadow-low`) |
| `--rt-well` | `none` | same | Extra shadow inside a recessed well |
| `--rt-tab-raise` | `0 0 1px rgb(44 45 39 / 14%), 0 1px 3px rgb(44 45 39 / 9%)` | `0 0 1px rgb(0 0 0 / 60%), 0 1px 3px rgb(0 0 0 / 35%), inset 0 1px 0 rgb(249 249 225 / 6%)` | Raised tab knob |
| `--rt-tab-edge` | `none` | `inset 0 1px 0 rgb(249 249 225 / 6%)` | Inner highlight on dark tab knob |
| `--rt-tab-lift` | `drop-shadow(0 0 0.5px rgb(44 45 39 / 22%)) drop-shadow(0 1px 1.5px rgb(44 45 39 / 10%))` | `drop-shadow(0 0 0.5px rgb(0 0 0 / 70%)) drop-shadow(0 1px 2px rgb(0 0 0 / 35%))` | Filter lift on glide layer |
| `--rt-shadow-low` | `0 0 1px rgb(44 45 39 / 10%), 0 1px 3px rgb(44 45 39 / 7%)` | `0 0 1px rgb(0 0 0 / 60%), 0 1px 3px rgb(0 0 0 / 30%), inset 0 1px 0 rgb(249 249 225 / 4%)` | Small lifted controls, pinned card ring |
| `--rt-shadow` | `0 1px 2px rgb(44 45 39 / 5%), 0 4px 12px -2px rgb(44 45 39 / 6%), 0 12px 32px rgb(29 30 33 / 9%)` | `0 1px 2px rgb(0 0 0 / 22%), 0 4px 12px -2px rgb(0 0 0 / 28%), 0 12px 32px rgb(0 0 0 / 38%)` | Floating surfaces, glass |
| `--rt-shadow-lifted` | `0 2px 4px rgb(44 45 39 / 6%), 0 10px 24px -4px rgb(44 45 39 / 10%), 0 28px 56px -8px rgb(29 30 33 / 16%)` | `0 2px 4px rgb(0 0 0 / 24%), 0 10px 24px -4px rgb(0 0 0 / 34%), 0 28px 56px -8px rgb(0 0 0 / 48%)` | Surface while dragged |
| `--rt-shadow-popover` | `0 0 0 1px rgb(44 45 39 / 7%), 0 12px 32px rgb(29 30 33 / 10%)` | `0 0 0 1px rgb(249 249 225 / 9%), 0 12px 32px rgb(0 0 0 / 50%)` | Tooltip, popover, dot chip, marker pin |

Clay opacity tokens (OKLCH voice tool chips):

| Token           | Light  | Dark   | Use                          |
| --------------- | ------ | ------ | ---------------------------- |
| `--rt-clay-top` | `0.97` | `0.58` | Chip top highlight lightness |
| `--rt-clay`     | `0.9`  | `0.47` | Chip body lightness          |
| `--rt-clay-low` | `0.82` | `0.38` | Chip shadow lightness        |
| `--rt-clay-ink` | `0.42` | `0.93` | Chip icon lightness          |

### Measured contrast (WCAG 2.x, computed from the declared pairs)

| Pair | Light on canvas / on `--rt-bg` | Dark on canvas / on `--rt-bg` |
| --- | --- | --- |
| `--rt-text` | 12.72 / 13.89 | 14.29 / 12.69 |
| `--rt-text-title` | 10.22 / 11.16 | 15.87 / 14.09 |
| `--rt-text-muted` | 5.56 / 6.08 | 7.22 / 6.41 |
| `--rt-text-faint` | 4.65 / 5.08 | 5.52 / 4.90 |
| `--rt-accent` | 4.58 / 5.01 | 8.06 / 7.16 |
| `--rt-accent-ink` | 5.70 / 6.23 | 9.24 / 8.20 |
| `--rt-error-ink` | 6.72 / 7.34 | 8.70 / 7.73 |
| `--rt-added` | 4.89 / 5.34 | 8.28 / 7.35 |
| `--rt-primary-text` on `--rt-primary` | 10.45 | 12.18 |
| `--rt-accent-text` on `--rt-accent-solid` | 4.69 | 6.61 |
| `--rt-tooltip-text` on `--rt-tooltip` | 13.01 | 9.37 |
| `--rt-tooltip-muted` on `--rt-tooltip` | 6.79 | 4.89 |

`--rt-text-ghost` is 2.30:1 on light canvas and 3.19:1 on dark canvas: below 4.5:1, so it is only for decorative grips and the sheet handle. Tinted backgrounds (`--rt-card`, `--rt-bg-hover`, etc.) are translucent and were not re-measured here; check a new pair against the actual surface before using it for text.

### Theme mechanism

- `themeTokens(".dt")` emits light tokens on `.dt`, dark tokens under `@media (prefers-color-scheme: dark)` when `:not([data-theme="light"])`, and dark tokens on `.dt[data-theme="dark"]`.
- `client/theme/page-theme.ts` reads the app's theme (class/attribute on html/body → `color-scheme` → painted background darkness → system). The panel's switch writes the overlay's choice for that site and follows the app again when switched back.
- Never add a third theme or a per-component palette. Add a semantic role token to `theme.ts` for both modes and mirror it in `tokens.json`.

## 3. Typography

One family: **Tiksara Sans** (`Instrument Sans`, variable 400–700, Latin subset), loaded through `document.fonts` under its own name; the fallback stack is `ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`. `font-synthesis-weight: none`; use only 400, 500, 600.

| Token | Size | Use |
| --- | --- | --- |
| `--rt-type-micro` | 11px | Dense metadata, line-number gutters (which use 10px literal), chip captions |
| `--rt-type-caption` | 12px | Tooltips, chips, section labels, hints, timestamps |
| `--rt-type-small` | 13px | Default UI text, tabs, rows, buttons, lens labels |
| `--rt-type-base` | 14px | Note field and input areas |
| `--rt-type-lead` | 17px | Inspector title and number |

- Base `.dt` is 13px / 20px, weight 400. Body copy is 14px / 21px for spoken passages (`SAID_TYPE`), used in the live caption and passage bubble so text does not resize as it lands.
- Global tracking is `-.005em` on every `.dt` element (set per element, not inherited); tabular numbers, chips, timestamps and marked values reset to `0`. Inspector headings use `-.015em`, the note field `-.01em`.
- Numbers that line up or change — counts, timers, line numbers, durations, diffs — use `font-variant-numeric: tabular-nums`.
- **There is no monospace.** `code`, `kbd`, `pre`, `samp` inherit the panel's font; code blocks read as 12px / 19px with syntax colors and a gutter.
- Headings and titles use `text-wrap: balance`; paragraphs and hints use `pretty`. Long paths and values use `overflow-wrap: anywhere` or ellipsis with a title/accessible name.
- Input fields are 13–14px; see §10 for the missing 16px coarse-pointer rule.

## 4. Shape and spacing

| Token | Value | Use |
| --- | --- | --- |
| `--rt-pill` | 999px | Count badges, progress bars, switch notches, dots |
| `--rt-radius-surface` | 16px | Floating panel, sheet corners, popovers |
| `--rt-radius-card` | 12px | Cards, note composer, code frame, diff well |
| `--rt-radius-row` | 10px | Buttons, rows, selects, inputs, tabs' outer rhythm |
| `--rt-radius-xs` | 8px | Tabs, well padding, small buttons, popover rows, switch |
| `--rt-radius-tiny` | 5px | Token chips, keycaps, small labels, resize grip |

- Radius values are tokens; a few component shapes use literal radii: the bar surface is `calc(--rt-radius-row + 5px)`, attachment chips 14px, thumbnails 8px, marker pin `11px 11px 3px 11px`, and circles for status dots, count marks, marker pins, orb and avatar-like icons.
- Hairline is `1px` and drops to `.5px` on 2dppx displays (`--hairline`), used as inset/outset ring on glass and seams instead of borders.
- `--hit` is 30px on fine pointers and 44px on `pointer: coarse`; rows grow to 44px min-height and note icons to 40px on coarse. Icon buttons are `var(--hit)` square with radius `calc(var(--hit) / 3)`.
- Depth: `--rt-shadow-low` for small lifted controls, `--rt-shadow` for surfaces, `--rt-shadow-lifted` while dragging, `--rt-shadow-popover` for tooltips/popovers. No panel uses a border-and-shadow pair except the glass hairline.
- `.glass` uses `backdrop-filter: blur(24px) saturate(1.8)` over `--rt-glass`, with an inner top highlight and hairline ring. Under `prefers-reduced-transparency: reduce` or `prefers-contrast: more`, it falls back to opaque `--rt-bg` with no blur.
- Spacing is written as literal px in the styles (2, 4, 6, 8, 10, 12, 14, 16, 20, 24, 32, 40…), not tokenized. Reuse the values already around the pattern.

## 5. Layout

- The overlay stage is `position: fixed; inset: 0`, `container-type: size`. Its root is a detached div portaled into a shadow root; host page layout is never touched except the margin/scroll-padding added when the panel or sheet takes space.
- The bar starts centered on the top edge, anchored to a corner or the middle of top/bottom with `SURFACE_GAP` 12px, and respects `env(safe-area-inset-*)` through `max(gap, inset)`. Drag snaps to the nearest placement in 280ms; a rubber band lets it overshoot slightly and returns.
- Floating panel width is `clamp`-like: request 420px (`PANEL_WIDTH.default`) between 320 and 760, capped to viewport minus 2×12px; height fills the viewport minus gaps. Panel enter: scale from its origin edge and opacity; bar/panel share one morphing `.dt-surface`.
- Pinning needs a viewport of 720px or more (`PIN_MIN_VIEWPORT`). Pinned panel takes up to 60% of the viewport width (`PINNED_SHARE`), extends full height with gap 0, and the page is visually rounded `32px` into the seam with a hairline + shadow (`--r`). A resize handle on the seam and header drag move/resize it. Adding margin/scroll-padding to `<html>` keeps content clear of the panel; viewport-fixed page elements ignore it.
- Below 720px the panel becomes a sheet at the edge the bar sits on: corners on that edge only, half sheet `max(50dvh, min(420px, 90dvh))`, full sheet `90dvh`, a drag handle (64px, 28px on a top sheet) with a 44×5px notch, and safe-area padding. A page open under it gets margin and scroll padding so inspected content scrolls clear.
- Note card width is `clamp(340px, 30vw, 480px)` and widens to 640px when code is expanded. The note tray docks bottom center above the bar; it clears the bar when centered and shifts beside floating panels at ≥720px.
- Voice composer is a bottom dock (48px row) inside the panel; its 56px orb sits in a 36px-deep notch cut into the dock's top edge. The open tray raises the dock, notch and orb together with a registered `--tiksara-dock-open` custom property; anchors place it beside the bar.
- The overlay never sets a global font, scrollbar, or cursor on the page; all its styles are scoped under the shadow root / `.dt`.

### Stacking

From `Z_INDEX` (`client/styles/tokens.ts`), low to high:

| Layer                               | Value           |
| ----------------------------------- | --------------- |
| Dots page layer                     | `2_147_483_000` |
| Pick capture layer and page overlay | `2_147_483_300` |
| Notes page and tray                 | `2_147_483_450` |
| Surface bar/panel/sheet             | `2_147_483_600` |
| Voice wave overlay                  | `2_147_483_620` |
| Note card page                      | `2_147_483_640` |
| Popovers/tooltips portal            | `2_147_483_645` |
| Crash notice                        | `2_147_483_647` |

A new layer takes a place in this list and in `Z_INDEX`; do not invent a nearby number.

| Breakpoint | Change |
| --- | --- |
| ≥ 720px | Panel floats or pins beside the page; resize and pin controls shown; sheet handle hidden |
| < 720px | Panel is a top/bottom sheet; pin and seam resize hidden; note tray spans the bottom; sheet handle and safe area |
| ≤ 720px | Voice ticker hidden; floating "Copy all" hides while an open tray raises the orb into it |
| ≤ 359px | Voice composer pickers drop their leading icon, keeping the label |
| container height ≤ 400px | Voice start picture hidden, start screen keeps what a session keeps |

## 6. Components

### Buttons and controls

```text
Is this the main action of the surface/card?
├── Yes → .dt-btn[data-variant="primary"]   (or .dt-voice-copy[data-variant="primary"], a raised tab-fill pill)
└── No
    ├── Is it a compact icon-only toolbar control? → .icon-btn (30px, 44px coarse) with aria-label + title
    ├── Is it one of a segmented set? → .dt-tab inside .dt-well, with the .dt-tab-glide knob
    ├── Is it a filter over overrides/corners? → .dt-lens with aria-pressed
    ├── Is it a copy/result action that swaps states? → .dt-copy (label → check mark)
    └── Otherwise a tonal action in a list/card/tray → .dt-btn
```

- `.dt-btn` is 30px tall, tonal (`--rt-bg-hover`), row radius; primary uses `--rt-primary`/`--rt-primary-text`; pressed state uses `--rt-accent-solid` or `--rt-bg-pressed`. Hover styles live inside `@media (hover: hover) and (pointer: fine)`.
- `.icon-btn` is icon-only, current color, radius `calc(var(--hit) / 3)`. `.ic-part` and state rules animate icon parts (e.g. pin rotates, slashed eye flips) with `aria-pressed`.
- `.dt-tab` sits in a `.dt-well` (a tonal recessed track); the selected knob `.dt-tab-glide > span` is a raised `--rt-tab` with `--rt-tab-raise` and glides by edges with `--rt-ease-spring`.
- `.dt-lens` filters the list; idle lenses (`data-idle="true"`) at 50% opacity, selected lens uses `--rt-primary`; lens strip edges fade via scroll-timeline mask.
- `.dt-copy` cross-fades two spans (copy icon/label → check); success uses `--rt-added`; the voice copy pill uses `--rt-error-ink` for `data-failed="true"`.
- Every icon-only control has `aria-label` and `title`. Every toggle that has a pressed state uses `aria-pressed`.

### Surfaces

| Surface | Class | Use for | Not for |
| --- | --- | --- | --- |
| Floating surface | `.dt-surface.glass` | Bar, panel, sheet, pinned panel | Static content |
| Panel head | `.dt-head`, `.dt-island`, `.dt-crumb`, `.dt-back` | Title, back trail, stepper, tabs, close | Toolbar (bar state) |
| Well / recessed track | `.dt-well`, `.dt-card`, `.dt-diff`, `.dt-code` | Tabs, diff rows, code frames, cards | Popovers |
| Note card | `.dt-note`, `.dt-note-composer.glass`, `.dt-element-code` | Composer on an element, source excerpt | Inspector rows |
| Tray | `.dt-tray.glass` / `.dt-tray-dock` | Note tray, docked trays under voice composer | Primary content |
| Tooltip | `.dt-tip`, `.dt-info-tip` | Hover/focus explanation | Actions |
| Popover | `.dt-popover` | Menus, select lists, voice trays | Hover hints |
| Toast/tray status | `.dt-tray-done`, `.dt-tray-error` | Copy all, undo, failures | Persistent errors (use `.dt-voice-problem`) |
| Empty state | `.dt-empty`, `.dt-empty-title` | No overrides, empty history, no sessions | Loading skeleton |

- Glass is only on surfaces that float over the page (`.dt-surface`, `.dt-tray`, `.dt-note-composer`); the code frame inside a note uses shadow tokens instead. Glass always falls back to opaque on reduced transparency/contrast.
- Popovers/tooltips portal to `.dt-popups` above the panel; they grow from their anchor (`transform-origin: var(--transform-origin)`), start `.98`/rise 4px and exit faster.
- Rows (`.dt-row`) are 38px (44px coarse), with number, text, property icons and a changed-class line; hover fills `--rt-bg-hover`, focus uses outline offset -2px.

### Dots, outlines, corners

- `.dt-dot` is a 28px round hit area anchored at the end of pinned text, with an ochre `.dt-dot-arrow` and a `.dt-dot-pin` number; plain dots hide the number until hover/focus/pressed. A hovered dot unfurls `.dt-dot-chip` horizontally (clip-path), chip background `--rt-tooltip`.
- `.dt-outline` draws a ring with `box-shadow` (never a border) around the inspected/aimed element: accent tone by default, `data-tone="resolved"` green, `data-tone="note"` primary. The picker marquee is accent with a 1px inset.
- `.dt-marker` pins numbered notes with a chat-bubble pin; its note clamps to 3 lines. Markers and dots scale/fade with scroll-area activity.
- Nested corner findings are drawn in `.dt-corner-drawing` as an SVG with container stroke `--rt-text-faint`, element stroke `--rt-accent` 2px, fits stroke dashed `--rt-text`, inset stroke faint; labels use `--rt-text-muted` and `--rt-accent-ink` with tabular numbers. A click on a corner dot opens the Corners lens.
- Empty corners lens says "No corner misfits left"; empty overrides list says "No overrides".

### Inspector, code, prompts

- Inspector head uses `.dt-num` accent ink and a 17px title; `.dt-diff` rows pair a property icon and label (12px) with measured values (11px, tabular). `.dt-token[data-change="added"]` is tinted ochre; removed values use a dashed outline and muted text.
- Code trace uses `.dt-code` with a 52px sticky gutter, 12px/19px lines, syntax colors, marked line tinted ochre with a 2px accent bar; removed marks dashed, added marks tinted. Scroll edges fade using scroll timelines.
- Prompt steps (`.dt-prompt`) show at pointer/focus (always on touch) with Copy prompt `.dt-copy`; labels: "Use an existing variant", "Add a variant for this style", "Allow on every <Component>". On a plain element the steps are Template, Token and Config, with "Use the token as it is", "Add a token for this style" and "Allow on every <p>".
- Hold to compare `.dt-btn` previews the page without the override; compare state strikes overrides and restores component classes.

### Voice place

- Voice opens in the floating panel as `.dt-voice` (start screen, then live session). The bar tab turns into a red live pill (`.dt-voice-toggle[data-live="true"]`, `data-phase="recording"`): pulsing `.dt-voice-rec` dot (1.6s), clock, voice meter (5 bars driven by `--level`), ticker and Stop; in the panel it stays a tab with the red dot.
- Live caption uses `SAID_TYPE` 14px/21px; words enter with blur/fade 260ms; the caret glows with the accent and mic level. The pointed element appears as a small code chip under the caption (soft blur/translate in).
- Feedback cards: `.dt-voice-card` with `data-kind="passage"` (right-aligned bubble, background `--rt-bg-hover`, radius `18 18 6 18px`) or `data-kind="feedback"` (agent output as plain text, with its muted detail in `.dt-voice-bubble > p`). Attachments (screenshots/call sites) stack above the passage with ±1° tilt, fanning up to 3 steps and flattening on hover/focus.
- Figures: annotated screenshots with chosen element outlined in ochre and arrow; `.dt-voice-figure` has hit area and zoom; outline labels name component/call site.
- Composer/dock: 56px circular `.dt-voice-orb` in the notch, controls 48px row, pickers (model/effort/agent/mic), closed dock hugs controls; opening a tray raises the edge, notch and orb together (260ms morph) and hides floating Copy pill on small screens.
- Run activity: `.dt-voice-run` status, thinking lines, tool list with colored clay chips (`--rt-clay-*` OKLCH, hue per action), token usage; failure/remedy in `.dt-voice-problem` (error 8% tint, blocker tint/bg-subtle).
- Settings fields: select `.dt-voice-select` (32px, hover tone), switch 40×24 with 18px thumb (radius xs/tiny, slides 16px with 160ms), number field, microphone meter, agent catalog popup.
- History: `.dt-voice-history` contains `.dt-voice-past` rows with label, facts (date/count/page metadata), open and delete actions; the session list lives in the voice head.
- Follow/apply: `.dt-voice-follow` panels and status dots; started-by-agent status in `.dt-voice-edit-*`; approval questions use the agent's own options and never auto-answer.

### Icons and illustration

- Icons are inline SVG with `currentColor` in `client/shell/icons.tsx` or the domain's icon module. Size follows the surrounding control (14–17px inline, 12px inside small chips); no icon library and no emoji as icons.
- The voice start illustration (`.dt-voice-picture`) is an inline SVG drawing of the page with lines and a pointing element, drawn with `--rt-text-faint` at low opacity; it is decorative (`aria-hidden`) and hides when the voice container is ≤400px tall.

## 7. Motion

Easing tokens in `theme.ts`:

| Token | Curve | Use |
| --- | --- | --- |
| `--rt-ease` | `cubic-bezier(0.22, 1, 0.36, 1)` | Default enter/feedback |
| `--rt-ease-morph` | `cubic-bezier(0.32, 0.72, 0, 1)` | Surface morph, panel scale, drag snap |
| `--rt-ease-exit` | `cubic-bezier(0.4, 0, 0.7, 1)` | Leaving, hover-out, quick fades |
| `--rt-ease-spring` | `linear(...)` sampled spring | Tab knob, picker glide, chip settle |

| Value | Use |
| --- | --- |
| 90ms | Tooltip exit, toolbar/lenses fade out, mic bar level step |
| 100–120ms | Press scale `.96` on button children, color and background transitions, marker leave, picker leave |
| 140ms | Tooltip enter, dot/marker opacity and scale, tray ghost leave, voice tooltip/pill exit |
| 160ms | Icon part transitions, tab color, surface toolbar return, lens/dot enter, note enter, fold close |
| 180ms | Popover enter (with scale .98, rise 4px), follow height, voice select close/refresh |
| 200ms | Fade/arrive, tray enter, note code sheet enter, shadow fade, progress bar, recording time rise, dock close |
| 220ms | Orb press scale, card arrival, fold open, count tick, icon rotate |
| 240ms | Bar surface morph (`width`, `height`, `inset`, radius), panel leave scale |
| 260ms | Tab knob glide (`left/right` with `--rt-ease-spring`), dot chip unfurl, cascade span, voice word/status enter, dock open |
| 280ms | Panel enter scale, surface snap (`SNAP_MS`), selected ring, voice figure swap, rubber-band snap |
| 200–360ms | Feedback card landing: figure fade 200ms (delay 60ms), body 320ms (delays 200–340ms), fill 360ms (delay 60ms) |
| 1.4s | Follow "waiting" dot opacity pulse (alternating) |
| 1.6s | Recording dot ring pulse |
| 2s | Voice shimmer sweep (thinking/analyzing) |
| 6s | Undo window on dismissed card/cleared notes, held while hovered or focused |

- Exits are faster than entrances: tooltip 140 in / 90 out; popover 180 in / 120 out; panel 280 in / 240 out; tray 200 in / 130 out.
- Cascades stagger children: panel list wait 50ms, step 28ms, span 260ms; push/pop/lens wait 40ms, step 20ms; stepper step uses no wait/step, span 140ms.
- `prefers-reduced-motion` disables animations and transforms globally; only opacity/background-color feedback transitions (120ms linear) and scroll-driven masks remain. Components with custom transforms repeat the guard (voice meter becomes opacity, recording pulse stops, orb glow static, figure swap cross-fades, attachments stop tilting).
- `prefers-reduced-transparency`/`prefers-contrast: more` remove glass blur and use opaque fills; `forced-colors` replaces shadow/tint state with system colors and outlines.
- Do not add new layout-property transitions; the surface morph (`width`, `height`, `inset`, border-radius), note/code expansion (`height`, width), follow/fold height, progress bar width, and dock anchor property are measured exceptions already in the code.

## 8. States

| State | Treatment |
| --- | --- |
| Clean page | Bar count shows a green check (`data-tone="clean"`, 10px), panel empty if opened says "No overrides" and "No corner misfits left" |
| Invalid config | Scanning pauses; panel shows every Zod issue in "Config issues" with the offending key in error ink |
| Override inspected | Inspector shows measured before → after per property; if component values can't be measured, an ⓘ explains why |
| Override removed while inspecting | Green outline (`data-tone="resolved"`), inspector says so, offers the next override |
| Dot hovered/focused | Chip unfurls with component + classes; all dots from the same call site ping (10px dot scaled/faded) and light up |
| Dot hidden | `data-dots="off"` fades all dots out; remembered per reload unless `rememberDotVisibility: false` |
| Pick mode | Aim outline follows pointer/keyboard; drag shows marquee; Esc steps back through note card → picker → list → panel |
| Note added/saved | Marker pin appears at element, tray count updates, Copy all copies markdown; after Clear, Undo tray for 6s (held on hover/focus) |
| Panel pinned | Page rounds 32px into seam, hairline + shadow, margin/scroll-padding added; seam drag resizes, header drag moves sides |
| Small screen | Sheet across edge; handle drag between half and full detents or drag away to close; end content scrolls clear |
| Sheet dragged away | Closes to bar; sheet height/placement remembered |
| Theme | Follows app theme by default; switch writes site choice (light/dark) and follows app again when toggled back |
| Dev route refused | Panel shows the reason text from the guard; dots/notes stay local |
| Newer release on npm | Overview shows version or "Update to <version>", copies a prompt for the agent; failure/unreachable shows running version |
| Voice idle on bar | Session tab; red dot when live; bar pill turns red with recording/paused state, clock, meter, ticker and Stop |
| Recording / paused | Recording dot pulses 1.6s (paused uses faint dot, no pulse); `Space` held hides outline; status says what's heard |
| Transcribing | Live caption words blur/stream; caret glows; quiet state after silence; analysis line says running |
| Agent writing cards | Analysis line "shimmer" with agent/model context; cards land one by one; run facts show duration/tokens |
| Agent failed / no network | Problem card names what happened and offers remedies (retry, pick another, install/sign in); no silent fallback |
| Dismissed card | Replaced by "Dismissed" row for 6s with Undo; held while hovered/focused |
| Sessions | History list newest first with first spoken line, date, item count, page; opening restores cards and Copy all |
| No active session | Start screen shows what a session keeps and "Kept on this computer" with info tip |
| Missing permission / no mic | Start button disabled with reason and remedy; test microphone shows live level when allowed |
| Edit mode | Off by default (`voice.apply`); when on, start/stop editing, current card status, tool list, report, and agent questions with its own options; Tiksara never answers for you |
| Dev route unavailable | Session on screen and history stay readable; new session needs the server |

## 9. Voice and copy

- Overlay copy is **English only**, sentence case, direct "you"; there is no i18n layer.
- Buttons name the result: "Start recording", "Pause", "Resume", "Copy all", "Copy what's left", "Record more", "Pin beside the page", "Update to <version>".
- The product terms are part of the interface: "override", "call site", "component", "plain element", "text token", "nested corner", "note", "session", "feedback card", "what you said", "Written by", "As you talk", "Sessions", "Apply as you talk", "Edit mode". Keep `docs/overlay.md` and `docs/voice.md` in the same words.
- Errors say what happened and what to do next, in the same tone: "Tiksara does not answer on … Add it to TIKSARA_HOSTS or allowedHosts." No bare "Something went wrong".
- Counts and durations stay short and tabular: `12 overrides`, `2m 14s`, `1.2k tokens`; labels stay in natural sentence case (the timer in the orb is a micro-label exception).
- Keyboard keys render as `<kbd>` with the key name, e.g. `Esc`, `⇧Enter`, `⌘C`; titles name the shortcut in parentheses (`Previous override (K)`).
- Never label demo/sample data as real. Status text appears only when it needs action or something happened.

## 10. Known deviations

Existing raw values and gaps. Do not add more; a change that needs a new token creates it in `theme.ts`, `tokens.json` and this file together.

- Spacing and many component sizes are literal px in the CSS strings, not tokens (only color, radius, type scale, motion easing, and clay opacity are tokenized).
- Some literal radii and type sizes sit outside the tokens: 10px count bubble/line-number gutter/screenshot captions, 11.5px pointed code, 12.5px thinking text, 1px/2px visual details; most 12/13px text matches tokens by hand. Use existing tokens first.
- Fields are 13–14px (`--rt-type-small`/`--rt-type-base`); there is no 16px coarse-pointer rule yet, so iOS can zoom a focused field. Do not widen the gap when adding a new field; if touched, give it 16px on `pointer: coarse`.
- `--rt-text-ghost` is 2.30 light / 3.19 dark, below 4.5:1; used only for drag grips and the sheet handle (non-text).
- Some raw colors remain inside component CSS for edges/shadows/masks: `#0000`, `rgb(0 0 0 / …)` in code scroll edges, `rgb(249 249 225 / 14%)` in tooltip code, `light-dark(…)` in code edge shades, and `oklch()` clay values that derive from `--rt-clay-*`. Colors that carry meaning use `--rt-*`.
- Glassmorphism (`.glass`) is used only for floating surfaces and always falls back opaque under reduced transparency/contrast; do not add blur to static panels.
- The surface morph, note/code expansion, follow/fold height, progress width and dock anchor property animate layout properties as measured exceptions. Do not extend that pattern to decorative elements.
- `examples/` are host apps with their own Tailwind/styles; they are excluded from the overlay design system.
