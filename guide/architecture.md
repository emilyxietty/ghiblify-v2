# Architecture

## State: a single Context, single source of truth

`src/contexts/AppContext.tsx` is the primary state container. The widget state shape is uniform across the canvas and dock:

```ts
type WidgetsState = {
  [K in WidgetKey]: {
    visible: boolean;
    position: { x: number; y: number }; // viewport-percent
    settings: WidgetSettingsMap[K]; // widget-specific
    inRightSidebar: boolean;
    dockWidth: "half" | "full";
    dockOrder: number;
    dockSettings: Partial<WidgetSettingsMap[K]>;
  };
};
```

Plus appearance, background state, guide/edit state, and transient drag state. `DockSurfaceContext` is only a render-surface marker; it is not a second store. No Redux, no Zustand.

Settings types (in `src/config/widgetConfig.ts`) deliberately do **not** include `position` or `visible` - those belong to the widget shell, not the widget content.

## API

```ts
const {
  widgets, // WidgetsState - read directly
  toggleWidgetVisibility, // (key) => void
  updateWidgetPosition, // (key, pos) => void
  updateWidgetSettings, // <K>(key: K, patch: Partial<settings[K]>) => void
  resetAllWidgets,
} = useAppContext();
```

`updateWidgetSettings` is generic - TypeScript narrows the patch type by the key you pass.

## Persistence: hybrid storage, diff-from-defaults

A single `ghiblify_widgets` key holds the state as a minimal blob: only fields that differ from defaults are written. `storage/hybridStorage.ts` writes registered keys to `chrome.storage` and a synchronous `localStorage` mirror, which keeps first paint free of an async defaults flash.

Widget persistence is debounced in `AppContext`; settings updaters do not write storage individually. Pomodoro timer state and location-tied caches remain local-only because they need synchronous cross-tab events or are machine-specific.

## Migration

On initialization, the legacy layout is read once (`widgets_state` plus per-key entries), built into the current shape, written as `ghiblify_widgets`, and the legacy keys are deleted. The one-time setup also seeds `chrome.storage` from pre-hybrid local values. `index.tsx` reconciles missing or stale mirror values from authoritative `chrome.storage` before it imports and mounts the app, so synchronous initializers cannot overwrite saved state with defaults.

Not all user content belongs in the widget blob. Todo items use `ghiblify_todo`, while Pomodoro and weather cache/election data keep dedicated keys.

## Widget rendering pipeline

```
App.tsx
  └── AppProvider (context)
        ├── LeftSidebar
        ├── RightSidebar (bookmarks)
        ├── RightDock
        │     └── DockWidget → WidgetRenderer
        └── Background (canvas)
              └── Widget → WidgetRenderer
```

`WidgetRenderer` maps a widget key to content once, so canvas and dock cannot drift into separate component lists. Placement arrays and dock width policy live in `widgetConfig.ts`. `Widget.tsx` owns canvas drag/resize/edit behavior; `DockWidget.tsx` owns the dock surface and opens the shared `EditWidget` panel with dock-scoped settings. That panel exposes Up/Down controls, while `AppContext` persists the resulting dock order.

## Drag and resize

In `widgets/Widget/Widget.tsx`:

- **Drag**: hold `d` and drag, or drag a widget that is already in edit mode. Interactive controls are excluded outside edit mode. Position updates on `mousemove`; on `mouseup` it snaps to the nearest grid line (2%, 50%, 98% of viewport) and commits to AppContext.
- **Resize**: the handle is only visible in edit mode. Behavior depends on config bounds: `fontSize`, `width`/`height`, a single `size`, or square-locked width/height for Notes. Updates flow through AppContext immediately.
- **Snap grid overlay**: `Background.tsx` shows the grid only when `isDragging === true`.

Holding `d` toggles `body.show-widget-outline`, which reveals outlines and quick edit/hide controls.

## Edit mode

`AppContext` owns the canvas `editingWidgetKey`; each `DockWidget` owns its local editor-open state so opening a dock editor cannot also open the canvas copy. Both surfaces use the same `EditWidget` component and support three exits:

1. Click outside the widget
2. Press Escape
3. Press Enter

Canvas exit handling lives in `App.tsx`; the shared editor handles the same exits when a dock `onClose` callback is supplied.

`EditWidget` (in `components/editor/EditWidget/`, alongside the pickers that exist for it) is rendered as an overlay by either wrapper. It reads the widget's config entry and conditionally renders controls (font slider, dark mode switch, time-format toggle, avatar picker, field selector, grid-mode toggle). Widget-specific behavior is keyed off `customControls` in `widgetConfig.ts`; dock edits and previews write to `dockSettings`, while canvas edits write to `settings`.

## Cross-widget signaling

Ordinary settings never use an event bus: widgets read context and `EditWidget` writes context. Targeted custom events remain for genuinely imperative coordination such as guide demos, a dock peek, a weather refresh, or synchronizing the canvas and dock copies of one Todo list mounted in the same tab (`storage/todoStorage.ts`, keyed per list). Keep those events namespaced as `ghiblify:*` and do not use them as parallel settings state.

## Pomodoro: a wall-clock deadline

`widgets/Pomodoro/Pomodoro.tsx` can be open in any number of tabs, or in none. The timer lives in one plain-localStorage blob, `ghiblify_pomodoro`, read and written only through `utils/pomodoroState.ts`:

1. A running period is stored as `endsAt`, the epoch ms it ends at. A paused or idle mode stores its remaining ms (`pomodoroRemainingMs` / `breakRemainingMs`), and each mode keeps its own.
2. Every tab derives the remaining time from `endsAt - Date.now()` and repaints itself on a short timer and on `visibilitychange`. Nothing writes per second, so a hidden, throttled, frozen or sleeping tab only repaints late; it never loses time. A tab opened after a gap shows the right time at once.
3. Writes happen only on user actions and on completion, and always read-modify-write the latest stored blob. Other tabs pick the change up from the `storage` event and re-read the blob.
4. Completion: each tab arms one `setTimeout` for the deadline from a non-timer task (Chrome's once-a-minute throttling of hidden tabs only applies to chained timers), and the repaint loop checks too. Whoever runs first takes the `ghiblify-pomodoro` Web Lock, finds `endsAt` still due, and writes the next period with `endsAt: null`. Everyone else finds it already null, so exactly one tab chimes. A period that ended more than two minutes ago completes silently.
5. Every write also sets the `pomodoro` alarm (`chrome.alarms`) to `endsAt`, or clears it. When it fires, `src/background/background.ts` runs the same claim and plays the user's chime: on Chrome and Edge through an offscreen document (`offscreen.html`), since a service worker has no localStorage or audio; on Firefox in the event page itself. A page that claimed first leaves it nothing to do, and a hidden widget is left silent, as it was before the alarm existed. This is what rings when the tab that pressed Play has moved on to a website or is frozen. On Chrome and Edge alarms keep wall-clock time, so they also ring on wake after the machine slept through the deadline; Firefox alarms count only awake time, so there a sleep still delays the period. Each page that loads the widget re-arms the alarm, since an extension update can drop it, and Firefox's event page re-arms it on browser start (Firefox does not keep alarms across restarts). Pages in a private window never set the alarm themselves; they ask Firefox's event page to set it from the blob it sees. Next to normal windows a private window's blob is separate while the alarm is shared, and in permanent private browsing the event page shares the pages' one private blob, so this is right in both.
6. Without the alarm (the web demo, or an alarm that was dropped and no page has reopened), the period completes the next time a page opens.

The v1 blob (a per-second count plus a `leader` tab id) and the older `pomodoro_*` keys are migrated at module load. If you add another time-based feature, store a deadline and derive from the clock; never count ticks.

## Background loading

`hooks/useBackground.ts`:

1. `chrome.runtime.getURL("background.json")` → fetched and parsed
2. Filter to films the user has enabled (`background_selection` in context)
3. Filter out URLs in `ghiblify_blacklist` (localStorage)
4. Pick a random link that isn't the current one
5. Return `{ currentBackground, filmTitle, loading }`

Every image is one of three kinds (`config/backgroundKinds.ts`): still, animated, or interactive. Show, in the picker and in Settings, picks which kinds rotate. It is stored as `show` in the `ghiblify_background` blob, absent when all three are on, and applies to favourites too. The picker lists, counts and bulk-selects only those kinds.

### Living backgrounds

Nine stills move by themselves and react to the cursor: eyes follow it, water ripples, steam parts. `config/livingBackgrounds.ts` lists them. WebGL has to read their pixels, which ghibli.jp does not allow, so they are served from `emilyxietty.github.io/ghiblify/backgrounds/<film>/` and listed under `animated` in `background.json` like any moving image. `URL_REMAP` in `backgroundStorage.ts` carries favourites and selections over from their old ghibli.jp URLs.

`Background.tsx` lays `living/LivingBackground.tsx`, a canvas, over the plain picture inside `.background-filter`, so filters and parallax apply to both. The engine (`living/livingImage.ts`) is a separate chunk that loads once the page is idle. If WebGL2 is missing or anything fails, or the user prefers reduced motion, the plain picture is what shows.

- `scenes.ts` holds one recipe per still, in the still's own 1920x1038 pixels: water shapes and paint colours, a point on each pupil.
- `eyes.ts` cuts the pupils out of the still and paints the white in behind them, so nothing is drawn by hand.
- Water is drawn at twelve frames a second in the film's own style: `ink` and `line` for Ponyo's outlines, `tint` for Spirited Away's soft pastels.
- The loop stops when only eyes are in the picture and they have settled, and slows to 20 frames a second when nobody touches the water.

To add one: push the unmodified still to `ghiblify/backgrounds/<film>/` in the site repo, put its id in `LIVING_IDS` and a recipe in `SCENES`, and in `background.json` replace its ghibli.jp URL in `links` with the new one in `animated` and `added`. Add the old URL to `URL_REMAP`.

`useInfoConfig.ts` separately fetches `movie_metadata.json` and exposes title/year/quote/etc. for the Info widget.

`movie_metadata.json` is the English text and the film keys. The other languages' titles, running times and quotes are in `film_text/<locale>.json`, under the same keys with quotes in the same order. `useFilmTexts` (`i18n/filmText.ts`) fetches only the active language's file; anything missing from it falls back to English. `useInfoConfig` keeps the index of the picked quote, so switching language translates the quote on screen instead of picking another.

These files live in `public/` so Vite copies them into `dist/`. Because they are fetched by an extension page, they do not need `web_accessible_resources` unless a normal web page also needs access.

## File structure invariants

- `components/ui/` = stateless, no context use, take props in and emit events out
- `components/dialogs|editor|overlays/`, `layout/`, `widgets/` = stateful, may use context, may know about layout
- `hooks/` = side effects and data fetching
- `config/` = static metadata only - no React, no JSX
- One folder per component, with co-located `.css`
- No `index.ts` barrel files - explicit imports only
