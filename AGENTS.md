# AGENTS.md

Guidance for AI assistants working in this repo. Read this first; consult `guide/` for deeper dives.

## What this is

**Ghiblify** is a Chrome extension (manifest v3) that replaces the new tab page with a Studio Ghibli-themed dashboard of draggable, resizable widgets over a randomized film background, plus bookmark and widget side panels.

- Entry point: `newtab.html` → `src/index.tsx` → `src/App.tsx`
- Background script: `src/background/background.ts` (a service worker on
  Chrome/Edge, an event page on Firefox). Its only job is the Pomodoro
  chime when no new tab is alive at the deadline
- Manifest: `public/manifest.json` (overrides `chrome_url_overrides.newtab`)
- Persistence uses `chrome.storage` with a synchronous `localStorage` mirror;
  timer/cache state that depends on the browser `storage` event stays local-only

## Tech stack

- React 19 + TypeScript (strict) + Vite 6
- `@crxjs/vite-plugin` for Chrome extension bundling
- `vite-plugin-svgr` (named exports, `titleProp: true`)
- Icons are dependency-free inline SVG components in `src/components/Icons/Icons.tsx`.
- Plain CSS, co-located per-component (no CSS modules, no Tailwind, no styled-components)
- State: a single React Context (`src/contexts/AppContext.tsx`)

## Commands

```bash
npm run dev          # vite build --watch - rebuilds dist/ on change
npm run build        # one-shot production build
npm run preview      # serve dist/
npm run deploy:demo  # build the web demo + copy it into the portfolio site
```

There are no tests, no linter, and no formatter configured. Don't add CI tooling unless asked.

**After making changes, always rebuild** (`pnpm build`) so `dist/` reflects
them - the unpacked extension loads from `dist/`, and a stale build means
the change is invisible in the browser.

To load the extension: `chrome://extensions` → Developer mode → Load unpacked → select `dist/`.

### Store builds

`public/manifest.json` is the Chrome manifest. `scripts/manifest-target.mjs`
patches the built copy in `dist/` per store; `scripts/package.mjs` zips it
under a version-stamped name.

```bash
pnpm package:chrome    # -> ghiblify-<version>-chrome.zip
pnpm package:edge      # identical bytes - Edge takes a Chrome MV3 package as-is
pnpm package:firefox   # + browser_specific_settings, - the `favicon` permission
pnpm package:all       # all three
```

Plain `pnpm build` / `pnpm dev` always leave `dist/` on the Chrome manifest,
so a Firefox package never strands the unpacked dev build.

Firefox specifics live in comments in `scripts/manifest-target.mjs` - the
gecko ID is permanent once published, and `data_collection_permissions`
must keep pace with anything new the app transmits. Validate a Firefox
build with `npx web-ext lint --source-dir=dist --self-hosted` (needs
Node >= 20).

## Directory map

```
src/
├── index.tsx, App.tsx, App.css       # entry, root, global theme vars
├── background/                        # background script + Chrome offscreen doc (Pomodoro alarm)
├── contexts/AppContext.tsx            # state hub - read this before editing widgets
├── config/
│   ├── widgetConfig.ts                # widget registry: defaults, constraints, controls
│   ├── avatarConfig.ts                # Ghibli character avatars
│   ├── livingBackgrounds.ts           # which stills are interactive
│   └── appConfig.ts                   # sidebar width, trigger zones, etc.
├── hooks/
│   ├── useBackground.ts               # picks a random film background
│   ├── useInfoConfig.ts               # film metadata + translated film text for Info widget
│   ├── useWeather.ts                  # Open-Meteo fetch + cache for Weather widget
│   └── useWidgetSettings.ts           # surface-aware (canvas/dock) settings read + write
├── storage/
│   ├── hybridStorage.ts               # chrome.storage source + local mirror
│   ├── backgroundStorage.ts           # filters + film selection persistence
│   ├── todoStorage.ts                 # task lists, one hybrid key per todo slot
│   └── legacyMigrations.ts            # one-shot read of v1 quickLinks blob
├── components/
│   ├── ui/                            # stateless primitives (Button, Dropdown, Icons, WidgetIcon, …)
│   ├── dialogs/                       # the app's modals
│   ├── editor/                        # the widget edit panel (EditWidget) + the pickers only it uses
│   └── overlays/                      # ambient page-level pieces (CursorEffect, RightDockGuide, …)
├── layout/
│   ├── Background/, LeftSidebar/      # full-bleed layout pieces
│   │   └── living/                    # WebGL stills that react to the cursor
│   ├── RightSidebar/                  # bookmarks slide-out panel
│   └── RightDock/                     # dock surface + dock widget wrapper
└── widgets/
    ├── Widget/Widget.tsx              # universal drag/resize/edit wrapper
    ├── WidgetRenderer/                # one content renderer for canvas + dock
    └── <Name>/                        # the 13 widgets (Notes and Todo also fill extra slots)
```

`components/ui/` = dumb. Everything else (`dialogs/`, `editor/`, `overlays/`, `layout/`, `widgets/`) may be stateful and read context.

## Adding/modifying a widget

You usually touch three places:

1. `src/config/widgetConfig.ts` - define the settings type, add to `WidgetSettingsMap`, `WIDGET_KEYS`, `WIDGET_CONFIGS`, and the applicable placement lists (`CANVAS_WIDGET_KEYS`, `LEFT_SIDEBAR_WIDGET_KEYS`, `DOCK_WIDGET_KEYS`)
2. `src/widgets/<Name>/<Name>.tsx` - the widget itself; reads `widgets[key].settings` from `useAppContext()`
3. `src/widgets/WidgetRenderer/WidgetRenderer.tsx` - map the key to its content once; the canvas and dock both reuse it

`App.tsx` and `LeftSidebar.tsx` do not need a new render branch. `AppContext.tsx` only changes if the widget should default to hidden (`HIDDEN_BY_DEFAULT`). Add a glyph to `WidgetIcon.tsx` if the widget appears in a picker.

Exceptions: `bookmarks` and `rightSidebar` live in `WIDGET_KEYS` for shared visibility plumbing but are not canvas widgets. Bookmarks renders in `RightSidebar`; `rightSidebar` controls the `RightDock`. Their positions are unused.

More than one of a widget = extra fixed keys ("slots"): `notes2`-`notes4` (`NOTE_KEYS`) and `todo2` (`TODO_KEYS`). They are canvas-only, hidden by default, and revealed blank from the first instance's edit panel. Append any new key to the END of `WIDGET_KEYS`: its index is the default `dockOrder`, so inserting mid-list reshuffles existing docks. See `guide/widgets.md`.

See `guide/widgets.md` for the full walkthrough.

## Critical conventions (don't violate without reason)

- **Positioning**: widgets use `left: Xvw; top: Yvh; transform: translate(-50%, 0)` - X is center-anchored, Y is top-anchored. Don't change this; it keeps the header stable when widget content resizes.
- **Drag trigger**: hold `d` to reveal widget outlines, then drag. A widget in edit mode can also be dragged directly. Resize handles only appear in edit mode.
- **Themes & palette**: 13 themes in `THEME_NAMES` plus a `highContrast` flag, all in `AppContext`. `<html>` gets `theme-<name>`, `palette-light`/`palette-dark`, and `high-contrast` classes. Style widget surfaces against CSS variables - don't hard-code colors. Legacy theme names are remapped via `LEGACY_THEME_RENAMES`.
- **Persistence**: one `ghiblify_widgets` blob holds only diffs from defaults. It is written through `hybridStorage` to `chrome.storage.local` plus the synchronous mirror. Visibility is diffed against each widget's real default. A one-time migration from legacy keys runs on first load.
- **Auto-sized / square widgets**: `weather` has no width/height bounds and auto-sizes to content. `notes` uses `squareLock: true`; its width and height resize together so `cardborder.svg` stays flush.
- **State flow**: visual widget settings read/write through `useAppContext()` or the surface-aware `hooks/useWidgetSettings.ts`. Custom events are reserved for imperative coordination (guide demos, dock peeks, refreshes, and same-tab duplicate instances), not ordinary settings flow.
- **Pomodoro is deadline-based.** The `ghiblify_pomodoro` blob stores `endsAt` (epoch ms) while running, and every tab derives the remaining time from `Date.now()`. Never count ticks: browsers throttle, freeze and sleep timers. A period ends through one claim under the `ghiblify-pomodoro` Web Lock, and only the claimant chimes. The blob logic lives in `utils/pomodoroState.ts`; every write there also points the `pomodoro` alarm at `endsAt`, so the background script can claim and chime when no tab does.
- **Breathe runs per tab.** Nothing about a session is stored; only its pattern, length, character and sound are settings. `breathePattern.ts` turns seconds into a phase, and the wave, the art, the label and the countdown all read from it.
- **New backgrounds** go in their film's `links` or `animated` in `public/background.json`, and again in `added` under today's date. That is what gives them the New badge and filter in the picker for 30 days.
- **No barrel files** (`index.ts` re-exports). Import concrete files directly.
- **Runtime JSON** is loaded via `chrome.runtime.getURL(...)`, not imported. Keep those files in `public/` so Vite copies them into `dist/`. Resources only need `web_accessible_resources` when a non-extension page must fetch them.

## Code style

- Functional components only, `React.FC<Props>` with an explicit `Props` interface.
- Co-located CSS file per component, BEM-lite class names (`.widget`, `.widget-header`).
- TypeScript strict - fix types, don't `any` your way out.
- Default to no comments. The code already does the talking.
- No emojis in code or commits.

## Commit style

Conventional-commit prefixes are in use: `feat(scope):`, `fix(scope):`, `chore(scope):`. Keep subject lines short and lowercase after the prefix. Example from history: `feat(pomodoro): add pomodoro timer`.

## Testing changes

There's no test suite. Verification = run `pnpm build`, reload the unpacked extension, open a new tab, and click through:

1. Toggle the widget on from the left sidebar
2. Hold `d` and drag to reposition - confirm snap behavior
3. Enter edit mode, exercise every control in `EditWidget`
4. Reload the tab - confirm state restored from the hybrid storage mirror
5. Open a second tab - confirm pomodoro stays in sync if relevant

If you can't verify in a browser, say so explicitly.

## The web demo (second build target)

The same source tree also builds an embeddable demo for the portfolio
site (`pages/ghiblify.html` runs it in an iframe). `BUILD_TARGET=web`
switches Vite to `base: "./"`, `outDir: dist-demo`, and a single
`demo.html` entry; `scripts/sync-demo.mjs` copies the result to
`../emilyxietty.github.io/ghiblify/demo` (override with argv or
`GHIBLIFY_SITE_DIR`).

`src/demo/chromeShim.ts` fakes the `chrome` namespace - in-memory
storage, a fixed bookmark tree, permissions that read as granted,
`search.query` that opens a new tab - and swaps `localStorage` for an
in-memory Storage so the demo persists nothing into the host site's
origin. `src/demo/index.tsx` must import it FIRST; hybridStorage and
i18n capture `chrome` at module scope.

Two rules this target imposes on ordinary feature work:

- **Never write a root-relative asset path** (`/assets/foo.png`). It
  resolves to the host site's root when the bundle is served from a
  subdirectory. Use `utils/assetUrl.ts`; Vite already handles `url()`
  in CSS via `base`.
- **`_favicon/` is Chromium-extension-only.** Gate any use on
  `utils/faviconCache.ts`'s `hasFaviconCache`, or the demo and the
  Firefox build emit a 404 per link.

After changing anything user-visible, `pnpm deploy:demo` so the
embedded copy isn't stale, then commit the site repo separately.

## Deeper reading

- `guide/architecture.md` - AppContext, hybrid persistence, rendering surfaces, the Pomodoro deadline
- `guide/widgets.md` - anatomy of a widget; how to add a new one
- `guide/conventions.md` - file layout, naming, styling, CSS variables
- `guide/gotchas.md` - non-obvious behaviors and traps
