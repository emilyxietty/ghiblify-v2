# Changelog

Notable changes per release. The in-app "What's new" modal no longer
mirrors this file — it points users to the Discord for live release
notes — so this stays as a developer-facing changelog only.

When bumping the version: update `package.json` + `public/manifest.json`,
then prepend an entry here.

## 2.5.7 — 2026-12-22

**Backgrounds**
- Nine interactive pictures, from Spirited Away, Ponyo and My Neighbour
  Totoro. Eyes follow the cursor, water ripples as it passes and
  splashes when clicked, and the bathhouse steam parts. The water is
  drawn in each film's own style. They replace the still versions of the
  same pictures, so favorites and selections carry over, and have an
  Interactive badge in Select Backgrounds.
- With reduced motion on, or where the browser can't run them, they stay
  ordinary stills.
- Show, in Select Backgrounds and in Settings, is now a multiselect:
  any mix of Stills, Animated and Interactive (beta). At least one stays
  on, and Select Backgrounds lists only those kinds. "Animated only"
  carries over as Animated plus Interactive.
- Interactive (beta) has its own section and filter in Select
  Backgrounds.
- A favorited moving picture that is deselected in its film keeps its
  film info.

**Film info**
- Titles, running times and quotes follow the language setting, and the
  film names in Select Backgrounds do too. The original Japanese title
  stays in Japanese everywhere. Switching language keeps the same quote.
- The type-in effect no longer goes blank when the new text is shorter,
  or cuts off the last line when a field is switched on after typing.

**Fixes**
- If the page crashes it reloads itself instead of going blank, for
  instance when a tab was left open while the extension's files changed.
- With parallax on, the background no longer slides to a new spot the
  first time the mouse moves in a new tab.

## 2.5.6 — 2026-12-10

**Backgrounds**
- New tabs open on their picture almost at once. Each tab downloads the
  next tab's picture while you use it, and the page paints it before the
  rest of the app has loaded, straight from the browser's cache: about
  30 ms instead of about half a second. The first tab after installing,
  updating or clearing the cache still loads it the old way.
- The eight films missing from Studio Ghibli's stills page are in: Only
  Yesterday, Ocean Waves, On Your Mark, My Neighbors the Yamadas,
  Ghiblies Episode 2, Tales from Earthsea, The Red Turtle and Earwig and
  the Witch. 378 stills, all marked New.

**Film info**
- Drag the rows in its Fields list to change their order. It had been
  stuck since the right-click menu went away; the hint on each row's
  grip is back in every language too.
- Quotes for six of the new films. The Red Turtle, which has no
  dialogue, shows its Japanese poster tagline instead.

**Widgets**
- Widgets that are on when a tab opens appear with the page instead of
  fading in about a fifth of a second behind it. Switching one on still
  fades it in.
- Weather shows its last reading, if it's under three hours old, while it
  fetches a fresh one, instead of a loading placeholder. A failed refresh
  keeps that reading up.
- Sticky notes show their formatting (headings, checklists, colours) from
  the first frame, instead of plain text for a moment after the extension
  loads or updates.

## 2.5.5 — 2026-12-01

**Pomodoro**
- The chime rings at the end of a period even when no Ghiblify tab is
  open - after the tab you pressed Play in has gone on to a website, or
  while it sits frozen in the background. On Chrome and Edge it also
  rings on time after the computer has slept mid-period. A hidden
  Pomodoro widget stays silent, as before.
- The timer keeps real time. It used to take a second off per tick in
  one tab, so it fell behind or stopped while that tab sat in the
  background, the computer slept, or the tab was closed. It now counts
  down to the moment the period ends, so every open tab shows the same
  time and any of them can finish the period.
- One chime per period, however many tabs are open. A period that ended
  more than two minutes before a tab noticed (say, overnight) finishes
  quietly.
- Focus and Break each keep their own paused time when you switch
  between them, and a custom length carries over to the next cycle.
- Setting the computer's clock back mid-period no longer leaves the
  timer stuck at full length, and in Firefox a new tab reached with Back
  shows the timer as it is now.

**Backgrounds**
- Choose how often the background changes: every new tab, as before, or
  once a day. It's in Select Backgrounds and in Settings. Refresh still
  swaps it.
- Cinemagraphs: film stills where one thing moves, such as the sea under
  the Spirited Away train, rain at Totoro's bus stop, or the radish
  spirit breathing in the lift.
- The older moving backgrounds are redrawn much sharper, and their black
  borders are gone.
- New images carry a New badge in Select Backgrounds for 30 days, with a
  filter to see just those.
- 5 new Spirited Away animated backgrounds: No-Face on the bridge,
  No-Face at Zeniba's tea table, Kamaji's boiler room, the train
  conductor, and the radish spirit waving fans on the balcony.

**Avatar**
- The radish spirit joins the avatar picker.

**Calm**
- A new widget for a short breathing break. A paper bird rides a wave:
  up to breathe in, down to breathe out. Flow is 5 seconds each way,
  Calm is 4 in and 6 out, and Reset adds a 5-second hold after every
  third breath. Sessions last 3 or 6 minutes.
- Right-click it to breathe along with the radish spirit instead, or to
  add forest or cicada sounds. Off by default; switch it on in the left
  sidebar.
- Focus mode fills the screen with the breathing, as Pomodoro's does with
  the timer.
- Its tabs, and Pomodoro's, fade away while a session runs.
- Pomodoro's buttons are plain icons now, like Calm's.

**Sticky notes**
- Three new hand-drawn borders: Totoro (acorns, oak leaves and Totoro
  with a leaf on his head), Soot sprites with konpeito, and Kodama
  peeking from the corners. Each note picks its own from the Border
  dropdown in its edit panel, alongside its own paper colour. They
  have no frame line, so the paper's own edge frames the note; turn
  the paper down until it's nearly clear and the frame comes back.
- The borders come alive for a few seconds when a new tab opens, then
  hold still: Chihiro blinks and tilts her head, Totoro blinks and the
  leaf on his head sways, a soot sprite hops, and the kodama turn to
  each other. With reduce motion on in your system settings, they stay
  still.
- The border can be turned off again: None is in the same dropdown. It
  went missing when the paper options moved to the Background row.
- The original border is now called Chihiro's note.

**Weather**
- The animated icons play for a few seconds when a new tab opens, then
  hold still. They used to loop for as long as the tab stayed open,
  which kept about a fifth of a CPU core busy. With reduce motion on in
  your system settings, they stay still.

**Permissions**
- Adds `alarms` and, on Chrome and Edge, `offscreen`, both for the
  background chime. Neither shows an install warning; the Chrome Web
  Store asks for a justification for each.

## 2.5.4 — 2026-11-24

**Backgrounds**
- Right-click the sidebar's background row for a menu: the picker's
  "N of M images selected" count, Select all, and Keep only favourites
  (N), which empties every film except its hearted images. With nothing
  hearted the row reads Deselect all. An open picker follows along, and
  the wallpaper is only re-picked when the one on screen leaves the
  rotation.
- Deselecting everything shows a bundled still (as offline does)
  instead of a black "No background found" screen.
- 16 new animated backgrounds: rain at the Totoro bus stop and jizo
  shrine, Totoro under his leaf, Chihiro in the rain, Boh and the soot
  sprites, konpeito soot sprites, kodama, Ashitaka in the healing pool,
  the forest canopy, Calcifer, Howl's bedroom, Jiji on the mug shelf and
  with Lily's kittens, and a plum blossom loop under Soothing.
- Whisper of the Heart gets its first animated background - Moon asleep.

**Bookmarks**
- Bookmark icons fall back to the site's icon by hostname, then to its
  initial, when the browser has none cached. A cache miss used to show
  the browser's generic globe (or a broken image) with no fallback; the
  same globe check now covers Quick Links.
- Clicking a bookmark shows the link cursor instead of the drag hand;
  the grabbing hand appears only once a drag has started.

**Avatar**
- No-Face joins the avatar picker.

The 2026-11-02 build, then numbered 2.5.5, was never published; its
changes ship here.

## 2.5.3 — 2026-10-02

**Palettes**
- Picking a palette recolours the app again. Consolidating the palettes
  after 2.5.1 left a second copy of the default colours in App.css that
  overrode every palette, so the sidebar stayed dark green with pale
  cream text whichever palette was chosen (light palettes painted pale
  text on pale buttons), and widget surfaces, text shadows, the focus
  ring and high-contrast borders ignored the palette too. The 2.5.2
  builds carried this.

**Clock**
- The minute changes on the second. The clock ticked on a one-second
  timer started whenever the tab opened, so it rolled over up to a
  second after the system clock; it now ticks on whole seconds and
  catches up as soon as a background tab is shown again. The date at
  midnight follows the same clock.
- Equal-width digits, so the clock no longer slides sideways as the
  minutes change.

## 2.5.2 — 2026-09-29

**Sticky notes**
- Up to four notes: "New note" in a note's edit panel adds one beside
  it, blank, in the same paper and size. It never reuses the first
  note, which the right dock may still be showing.
- Checklist boxes line up with their text at every note size. They
  were a fixed 14px square, so once a note's text stepped down to
  12px or 10.5px they sat low and towered over the letters.
- The painted border stays inside the paper at every corner style (the
  Soft setting used to slice through its corner loops), and the
  placeholder is a shorter "Type here…" that wraps inside small notes.

**Todo**
- A second to-do list: "New list" in the list's edit panel adds one
  beside it, with its own tasks, in the same look and size.
- The "Add a task" field and the rows follow the corner style, and the
  edit / delete icons are larger.

**Film info and avatars**
- Every film carries at least ten quotes, and Soothing (Beta) gets
  Hayao Miyazaki interview quotes of its own.
- New avatars: Sheeta, plus the Pomodoro break stickers (Mei, Soot
  sprite, Heen, Chibi Totoro, Catbus). The avatar picker is a compact
  dropdown that previews on the canvas as you hover.

**Cursor**
- New "Walking soot" cursor: three soot sprites that trail the pointer
  at different speeds and bunch up when it rests.

**Sidebars**
- The left sidebar, the bookmarks panel and the right dock never take
  more than 90% of the window, so a narrow window keeps part of the page
  visible beside an open panel.
- The sidebar's Guide / My socials / Buy me a Coffee buttons wrap onto
  a second row instead of being cut off mid-word in a narrow sidebar.

**Other widgets**
- Greeting: the name can be set from the edit panel.
- Weather: long place names stay on one line in the edit panel and the
  location dialog.

**Options page**
- The Frost palette's ink matches the new-tab page; the options page
  carried its own copy of the palettes, which had drifted.

**Housekeeping**
- Removed the retired widget right-click menu, other unreachable code,
  and 16 unused Google app icons.

## 2.5.1 — 2026-08-17

**Backgrounds**
- Animated wallpapers are filed under the film they come from rather
  than one "animated" pseudo-film, and the last hotlinked stills are
  self-hosted (one was plain `http`, which the CSP refused outright, so
  it had never rendered).
- Selection is per image now, folding away the three settings that each
  said "do not rotate these" in a different shape. Added The Tale of the
  Princess Kaguya.

**Widget surfaces**
- Weather, Notes, Todo and Pomodoro all take the one Background row
  (tint / ink / opacity / blur); the weather style system is retired and
  its mood card is a palette chip. Weather now ships fully transparent
  by default.
- Fixed the text-highlight blur, which never applied at all: the slider
  showed 60% over text with no blur on it, and only started telling the
  truth once dragged. It now reads the effective blur, and "Frosted"
  cannot select a zero-strength frost.

**Film info**
- Per-line highlight blur, drag-reorderable fields, and a type-in speed
  control (also on Time, Date and Greeting).
- Wrapped quotes no longer overlap: an inline box's vertical padding
  overflows its line box, so at the default leading each line's
  highlight grew into its neighbour and the tint painted twice over the
  seam. Line spacing now scales with the widget instead of staying
  pinned to 16px.

**Quick Links**
- An emptied Quick Links stays empty. It used to re-seed a Google tile
  the moment you deleted your last link, so the widget could not be
  emptied; there is an always-visible "+" instead, and a fresh install
  no longer starts with someone else's search engine.
- The empty list popup shrinks to its one row instead of wrapping a
  420px slab around it.

**Search**
- Removed search by voice. The mic button, its Web Speech wiring and
  the microphone prompt are gone; the pill keeps clear / lens / go.

**Frost palette**
- Focusing a text input no longer turns it into a white box with white
  text on it — the focus state was missing the tint override the resting
  state already had.

**Migrations**
- Schema 8 carries two retired settings across: weather's frosted /
  smoked glass becomes the equivalent Background row values, and
  Pomodoro's small / medium / large presets become the free-resize
  width and height they measured.

## 2.5.0 — 2026-08-07

- Added a rich Notes editor with links, lists, indentation, dividers,
  clear-formatting, and a contextual toolbar.
- Expanded the right dock with per-widget alignment, width, ordering,
  independent surface settings, and a first-use guide.
- Reworked Weather, Quick Links, Google Apps, widget surface controls,
  edit-mode dragging, stacking, and the onboarding tour.
- Hardened the hybrid-storage startup sequence and added ordered widget
  schema migrations that preserve 2.4.0 layouts and visual settings.
- Removed the previous-wallpaper prepaint handoff so a new tab displays
  one selected background rather than flashing between two images.

## 2.4.0 — 2026-08-03

Large settings + widget pass. Highlights:

**Permissions**
- `bookmarks` and `audioCapture` (voice search) moved to
  `optional_permissions` — a fresh install now asks for neither.
  `geolocation` stays required: Chrome refuses to make it optional
  (it's on the documented not-optional list), so the user-facing
  switch for it is an app setting (`weather.useDeviceLocation`) that
  gates whether the API is ever called.
- Permission switches are `<button role="switch">`, not checkboxes in
  a `<label>` — a label-forwarded click doesn't carry the user
  gesture `permissions.request()` requires, so the old toggles
  silently refused to move.

**Settings modal** (new; gear in the sidebar footer, plus a hover-only
gear on each sidebar section heading that opens it scoped)
- Per-area toggles and resets: widgets, appearance, background, cursor.
- Raw localStorage inspector grouped by area — key, size, expandable
  value, per-key delete. Every delete, including reset-everything,
  goes through a confirmation dialog.

**Corners** — one `--radius-unit` drives the whole `--radius-*` scale;
Square / Rounded / Soft picker in the sidebar's Appearance section.
Padding scales with it (`--pad-scale`), controls take `--radius-control`,
Quick Links tiles and sidebar toggles become circles at Soft, and
concentric `--radius-nested-*` keeps nested surfaces from pinching.

**Weather** — rebuilt. `sections` + `iconsOnly` replaced by one
`detail` scale (Icon / Now / Hourly / Full), which removed the
min-one-selected rule, the disabled-checkbox state and the half-dock
special case. Style is one group (Plain / Card + animated icons).
Daily is now rows with temperature range bars (Apple/Google pattern)
instead of a second copy of the hourly strip. Manual city picker
(Open-Meteo geocoding) in a modal, plus refresh-now.

**Search bar** — Google-style pill: live suggestions, local search
history with per-entry delete, voice search (Web Speech), Google Lens
image search, clear + go buttons. Submitting still routes through
`chrome.search.query`, so the user's default engine is respected.

**Widgets**
- Pomodoro: 5 synthesised completion chimes + volume, both in the
  right-click menu as cascades.
- Text highlight for Time / Date / Greeting / Info — colour, opacity,
  ink choice, 5 recent colours, shared picker across right-click and
  edit panel.
- Type-in: text reveals a character at a time on load, then stays.
- Quick Links: add/edit in a modal, permanent add tile, favicon
  fallback chain (exact URL → www variant → origin → remote lookup),
  stronger URL normalisation.

**Edit mode** — the overlay is now a side panel beside the widget:
labelled rows, draggable by its title, click-to-front stacking.

**Context menus** — grouped cascades throughout, hover previews that
demo a setting live on the widget before you pick it, a 320ms close
delay plus hover bridge so cascades stop vanishing mid-reach.

**Misc** — guide gains a bottom-centre "Exit guide" button; rainbow
cursor retired for a shikigami paper-bird trail; z-index layers
consolidated (portalled menus set theirs inline so component surfaces
can't outrank them).

## 2.3.0 — 2026-05-10

- Imgur backgrounds moved to GitHub Pages
  (`https://emilyxietty.github.io/ghiblify/imgur/`). Extension `.zip`
  drops from ~16 MB back to ~3.2 MB — actually smaller than 2.1.0
  was. Offline behavior unchanged (the 6 bundled ghibli.jp fallbacks
  still ship locally).
- Black flash on new-tab fixed. `newtab.html` now has an inline
  script that paints the previous tab's wallpaper on `<body>` from
  `localStorage` BEFORE React mounts, plus a `<link rel="preload">`
  hint for faster decode. `body.background-color` softened from
  pure black to a Ghibli-dark tone (`#1f2620`) so the brief decode
  moment looks intentional. `.background-loading` is now transparent
  so the pre-paint shows through.
- Shift restored as an alternative drag-affordance key — works
  alongside `d` (either alone, or both held). Mitigations baked in
  for the original Shift gotchas (Cmd+Shift+4 keyup-swallow → next
  mousemove with no shift modifier clears state; typing capitals
  inside inputs is still safely ignored).
- Pomodoro play button no longer renders gigantic in focus mode.
  Root cause: the `PlayCircleFilledWhite` SVG path was authored
  against a 48×48 viewBox, but the Icons module renders all icons
  in `0 0 24 24` — the path drew at 2× scale and overflowed.
  Replaced with the standard 24×24 PlayCircle path.
- Todo widget: bigger, bolder checkmark — replaced the thin
  Material check (which had built-in viewBox padding making it
  read as ~10 px in an 18 px box) with an inline stroke-based
  polyline check. Also fixed a stuck-empty bug: emptying a todo's
  text and clicking away now auto-deletes the item instead of
  leaving an unclickable blank row.
- Discord invite URL updated across Report / Socials / Changelog
  modals (`8re4UaZ2fX`).
- Info widget joins Time / Date / Greeting in supporting text-shadow
  strength control. Slider + cascade preset submenu surface
  automatically since the EditWidget + context-menu logic auto-
  attach to any widget with `textShadow` in settings.
- Widget overflow auto-nudge added. Widgets that would clip past
  the viewport on a small screen auto-shift inward, returning to
  their original spot when the window grows. Stored position is
  untouched — only the rendered transform offset adjusts.
- Welcome-guide widget toggles readable on every theme. Inactive
  state was washing out on light-card themes (Spring, Peony, Light,
  Mint, Butter, Sky) because the color was a 65%-toward-transparent
  mix of `--light` — fine on dark themes, illegible on light ones.
  Now uses `--light` at full opacity.
- Font picker (Default / Fredoka / Space Mono) added in the left
  sidebar, with each option rendered IN its font as a live preview
  and an Aa chip in the collapsed section that tooltips the active
  font on hover.
- Sticky top + bottom button bands in the left sidebar — Guide /
  Socials / Coffee at top, Report / Rate / Language / version at
  bottom. Both flush against the sidebar edges with a soft inner-
  edge gradient fade so scrolling sections tuck under cleanly.
- Real TikTok brand mark in the Socials modal (was a music note);
  My Socials button now uses a person-add icon (was a heart).
- Weather widget loads with a layout-shaped skeleton (shimmery
  bars + circular icon placeholders with the spinner inside)
  instead of a single centered spinner.
- Text-shadow control cascade menu on right-click — submenu with
  preset 0/50/100/150/200% values for quick adjustment without
  opening the EditWidget overlay.
- Inline SVG icon factory bug fixed — `width`/`height` moved from
  inline style to SVG attributes so external CSS rules can size
  icons cleanly (consumer CSS like `.socials-icon svg { width: 24px }`
  was being beaten by the inline `1em` style).

## 2.2.0 — 2026-05-03

- Background images now reliably load worldwide. The kiki gallery and a
  handful of other wallpapers used to break in the UK and a few other
  regions because their imgur host is unreachable there; all 45 are now
  bundled with the extension as compressed WebPs and load from local
  disk. Adds ~13 MB to the extension package.
- Real Discord brand mark in the Socials and Report modals (replaces
  the generic chat-bubble icon).
- "Report a bug" Discord card subtitle updated across all 7 locales to
  match its purpose.
- Chrome Web Store listing now localizes for the user's Chrome UI
  language (description + toolbar tooltip), via the manifest's
  `default_locale` + `_locales/<lang>/messages.json`. Hybrid setup —
  the in-app Language switcher still works exactly as before.
- "What's new" modal points users to Discord for live release notes
  instead of carrying release notes in code (no more code-bundled
  changelog → no more rebuild-per-tweak loop). The version chip in the
  sidebar now reads straight from the manifest at runtime so it can
  never drift from what actually shipped. Removed `src/changelog.ts`.

## 2.1.0 — 2026-04-29

- New right sidebar — slide it in from the right edge to keep your
  favourite widgets always within reach.
- Drag-and-drop to reorder, half or full widths, and a glass background
  option so the dock matches your vibe.
- Cursor animations — soot sprites, sparkles, falling petals, hearts,
  leaves, and a few more whimsical trails.
- Polish on the Welcome guide, palette dropdowns, and the Frost theme.
- Bug fixes — sticky shift outline, the todo list cap, scrollbar
  overlap, and a handful of smaller papercuts.

## 2.0.0 — 2026-04-25

- Complete revamp of Ghiblify — fresh design, smoother animations,
  faster everything.
- Language support for 7 languages: English, 日本語, Español, Français,
  中文, Português, 한국어.
- Faster loading and a more reliable saving layer so your settings
  come back instantly.
- Better edit and drag handling — Edit Mode, Drag Mode, and Shift-drag
  now coexist without stepping on each other.
- 14 new themed palettes including a glassy Frost mode, plus
  high-contrast accessibility.
- Bookmarks panel slides in from the right edge with cross-folder drag
  and search.
- New widgets and refreshed designs — weather card with mood-aware
  backgrounds, sticky notes, pomodoro, and more.
