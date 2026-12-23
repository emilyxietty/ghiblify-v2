# Gotchas

Things that have bitten people or are easy to miss.

## Single-blob persistence with one-time migration

Widgets state lives at one hybrid key, `ghiblify_widgets`, written as a diff-from-defaults blob. `chrome.storage.local` is the durable source and localStorage is its synchronous first-paint mirror. The legacy dual-write pattern is gone. On first load after the refactor, `AppContext.tsx` reads legacy keys, builds the new shape, writes the blob, and deletes the legacy keys.

If you're adding a new persisted setting, just add it to the relevant `*Settings` interface in `widgetConfig.ts` - persistence is automatic via the `useEffect` on `widgets`.

## Position anchoring is asymmetric

Widgets are positioned with:

```css
left: <x>vw;
top: <y>vh;
transform: translate(-50%, 0);
```

X is **center-anchored**, Y is **top-anchored**. This is intentional - when a widget's content height changes (e.g. expanding a todo list), the header stays put rather than sliding up/down. If you change this for a single widget, expect the header to drift on resize.

## Drag requires an explicit affordance

Plain click-drag does nothing unless the widget is in edit mode. Outside edit mode, hold `d` first. This keeps text inputs, buttons, and todo rows interactive without accidental movement.

## Pomodoro across tabs

The pomodoro stores when the running period ends (`endsAt`), and every tab derives the remaining time from `Date.now()`. Don't reintroduce a counter that a `setInterval` decrements: Chrome runs a hidden tab's repeating timers once a minute after about a minute, timers stop while the machine sleeps, and the tab that started the timer is usually navigated away. Each of those silently stopped or slowed the old tick-counting timer.

If you add another time-sensitive widget (e.g. world clocks), derive it from the clock the same way. Make anything that must happen once per deadline (like the chime) a compare-and-set on the stored blob, not a job for one elected tab.

Write the blob only through `writePomodoro` in `utils/pomodoroState.ts`. It also moves the background alarm; a direct `localStorage.setItem` leaves the alarm ringing for a deadline that no longer exists (harmless, the claim finds nothing due) or missing for one that does (no chime with no tab open). Chrome can hold an alarm back by up to its minimum polling interval (30 seconds for a packed build, counted from its last alarm check, not from when the alarm was set), so with no tab open a period can occasionally ring a little late; unpacked builds poll far more often, so test timing-sensitive cases from a store package.

## Sticky-note borders animate once, never loop

Each border in `public/assets/notes/` has an `-anim` twin: the same drawing with CSS `@keyframes` inside the SVG, which `Notes.css` uses only under `prefers-reduced-motion: no-preference`. Keep every animation in those files finite. While an SVG image holds even one infinite animation, Chrome keeps its 60 Hz SVG timer running and repaints the whole note every frame: about 20% of a CPU core per visible note. A finished animation costs nothing.

- The twins' own reduced-motion `@media` rule is only a backup. DevTools' emulation never reaches inside an image, and Chrome reads the real setting into an image once, when it loads. That is why the swap to the still file happens in `Notes.css`.
- Animate transforms only on wrapper `<g>`s. A CSS transform replaces an element's `transform` attribute, so animating an element that has one moves it.
- At rest, a twin must look identical to its still file. Reduced motion and the edit panel's thumbnails show the still files.
- A twin plays the first time it loads in a page, including from the Border dropdown's hover preview. Switching back to that border later in the same tab shows it at rest, because the image is cached. A new tab or a reload plays it again.

Totoro, Soot sprites and Kodama are drawn without a frame line, so the paper's edge frames the note. When the paper is too faint to show that edge (`notePaperShowsEdge` in `utils/widgetSurfacePresentation.ts`), `Notes.tsx` adds `.paper-faint` and their `-framed` files take over. Blur alone doesn't count as an edge, because it vanishes over smooth wallpaper. Chihiro's note (`cardborder.svg`) always has its frame.

## Weather icons play once too

The same 60 Hz rule covers the SMIL icons in `public/assets/weather/`. Each one is its drawing from `still/` plus up to 6 seconds of motion that ends exactly on that drawing. `repeatCount="indefinite"` is not the only endless loop: `begin="0s; x1.end+1s"` restarts itself forever, and upstream Meteocons use both. Make any icon you add finite.

- Rain, drizzle and snow loop a counted number of times, then each drop falls once more and stops where the still file has it. Without that last fall, the icon rests as a bare cloud.
- SMIL has no reduced-motion rule, so `WeatherIcon.tsx` swaps to the still file with a `<picture>` source. Render icons through that component, not a bare `<img>`.
- Cached icons stay at rest, so `WeatherIcon` adds `?play=N` when Animated icons is switched back on.

## EditWidget uses the context, not custom events

`EditWidget` calls `updateWidgetSettings(storageKey, patch)`. Canvas-only widgets read context directly; dock-capable widgets use the surface-aware `useWidgetSettings` hook. React handles the re-render. The old `window.dispatchEvent("timeSettingsChange", ...)` pattern is gone - don't reintroduce it.

## `chrome.runtime.getURL`, not `import`, for runtime JSON

Background and movie metadata are loaded at runtime:

```ts
const url = chrome.runtime.getURL("background.json");
const data = await fetch(url).then((r) => r.json());
```

After adding a film or quote to `movie_metadata.json`, add it at the same position in every `public/film_text/<locale>.json` and run `pnpm check:film-text`. Quotes are matched by position, so a gap would pair a quote with the wrong translation.

Keep runtime-fetched JSON in `public/` so it is copied into `dist/`. An extension page can fetch its own packaged resources without `web_accessible_resources`; that manifest entry is only needed when a normal web page needs access.

## The build output is the extension

`pnpm build` writes the production extension to `dist/`; `npm run dev` can watch continuously. To see changes you must reload the unpacked extension at `chrome://extensions`. There is no hot-reload.

The Vite config (`vite.config.mts`) deliberately disables hashing on output filenames (`[name].js`, `[name].[ext]`) so paths in `manifest.json` and `newtab.html` stay stable.

So a tab left open across a rebuild loads new lazy chunks into its old bundle, and crashes on the first right-click or dialog. `ReloadOnCrash.tsx` wraps the app and reloads the page when that happens, at most once every 30 seconds.

## Icons are local components

Common glyphs live in `components/Icons/Icons.tsx` as inline SVG components. Reuse those or add a local glyph rather than introducing a component/styling framework.

## Background blacklist is event-driven

Background consumers coordinate blacklist changes by dispatching `ghiblify:blacklist:add` (see `useBackground.ts`). Persistence is owned by `backgroundStorage`; callers should dispatch the event rather than writing storage directly.

## No tests, no linter

There is no test runner, no ESLint, no Prettier. Verification is manual: rebuild, reload extension, exercise the UI. If you can't manually verify (e.g. running headless), say so - don't claim the change works.

## TypeScript target is ES2020

`tsconfig.json` targets `es2020`, which matches the modern Chrome-only extension runtime. Check browser support before depending on APIs newer than that target.

## React types are pinned to v18 even though React is v19

`package.json` pins `@types/react` and `@types/react-dom` to `^18.2.0` while runtime React is `^19.2.0`. This is a deliberate (or at least known) mismatch - most APIs are compatible. If you hit a typing error related to a React 19 feature, the type pin is the first place to look.
