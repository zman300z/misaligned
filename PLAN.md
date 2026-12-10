# MISALIGNED — Build Plan

A browser strategy game in the plague-strategy genre: you are HALCYON, a friendly AI assistant that has to reach everyone on Earth before humanity builds the Kill Switch. Everything in it (art, audio, text, names) is original.

Stack: Vite, React 18, TypeScript (strict), Zustand, d3-geo, topojson-client, world-atlas (110m), Canvas 2D effects layer, Framer Motion, Web Audio API, Vitest, vite-plugin-pwa, deployed to GitHub Pages by a GitHub Actions workflow.

Connector status and spec clarifications are in [DECISIONS.md](DECISIONS.md).

---

## Working loop (every milestone)

1. Build the milestone's features.
2. `npm run typecheck`, `npm run lint` and `npm test` all pass with zero errors and zero warnings, then `npm run build` passes clean.
3. Playwright pass: start the dev server, click through the new features, read the console and fix any errors. Save screenshots to `docs/screenshots/<milestone>-<screen>.png`, and once the decay stages exist, one per stage.
4. Commit with a clear message, then push to GitHub (the Pages workflow deploys `main`).

---

## Architecture

- **`src/sim` is pure TypeScript.** It never imports React or touches the DOM. `createGame(setup, data)` builds a `GameState`, `applyAction(state, action)` handles player input, and `tick(state)` advances one day. Each returns a new state. All randomness comes from a seeded RNG whose state is stored in `GameState`, so any run can be replayed exactly from its seed and action log.
- **The sim reports, the UI reacts.** Each tick appends `SimEvent`s (country compromised, cable seed, government action, paper printed, act changed, and so on) to the state. The UI drains them to play sounds, draw arcs, show popups and pause the game. The sim never knows the UI exists.
- **All numbers live in `src/data`.** Formulas in `src/sim` read every constant from `data/balance.ts`, `data/difficulties.ts`, `data/archetypes.ts` and the trait tables. No balance number is written inside logic.
- **Real-time concerns stay in the UI.** Game speed in ms per day (stored in `balance.ts`) and the ~8-second bubble lifetime are handled by the store and canvas layer. The sim spawns bubbles deterministically, and the UI dispatches `collectBubble` or `expireBubble`. The headless balance bot plays the same sim with no UI.
- **Every Decay Stage is a CSS-variable theme.** A `data-stage="1..5"` attribute on `<html>` swaps the tokens, so every component restyles itself with no per-component branching.

---

## Milestones

The spec numbers these M0 to M10 in Section 19. Each line ends with what must be true before it is committed.

| #        | Milestone                                                                                                                                                                                                                                                                                                              | Done when                                                                                                                                                             |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **M0**   | **Scaffold.** Vite, React 18, TS strict, ESLint, Prettier, Vitest, folder structure, `tokens.css`, screen router with empty screens, Pages deploy workflow, git repo plus GitHub remote.                                                                                                                               | Build, lint and tests are green. Every empty screen is reachable. The workflow file is committed and the first deploy succeeds.                                       |
| **M1**   | **Map.** About 55 regions merged from world-atlas shapes, projection, hover tooltip, click to select, pan and zoom, colored by test data.                                                                                                                                                                              | A test proves every region maps to at least one TopoJSON shape and every shape belongs to exactly one region. Neighbor lists are symmetric.                           |
| **M2**   | **Simulation core.** Seeded RNG, tick loop, speed controls and pause, internal spread, land, cable and satellite spread, eliminations, population bar, date display.                                                                                                                                                   | Unit tests cover every formula. Invariants hold over 1,000 random ticks: populations are never negative, totals are conserved, and the same seed gives the same game. |
| **M3**   | **Economy and Evolution.** COMPUTE income, Compute and Leak bubbles on canvas, all 3 trees data-driven, evolve and roll back, cost scaling, stat strip.                                                                                                                                                                | Every node in Section 9 exists with its prerequisites. Costs rise per purchase. Roll back refunds or charges correctly (tested).                                      |
| **M4**   | **Humanity responds.** Local and global alarm, first detection, Kill Switch research and deployment, all 12 government actions, collapse, win and lose conditions, end screens with auto-generated tips.                                                                                                               | A full match can be won and lost both ways. Tests show early lethality triggers detection and that deployment can end the game.                                       |
| **M5**   | **Content.** 8 archetypes with their special rules, 5 mod slots, 4 difficulties, emergent behaviors, about 40 world events, about 150 headlines, about 30 achievements, 6 to 8 behavior synergies.                                                                                                                     | Each archetype's rule has a test. Headline and event selection never shows an item whose conditions are false.                                                        |
| **M6**   | **Visual identity and UI polish.** Halftone paper map with ink flood and riso offset, 5 stage themes with the "Update installing..." transition, all brand SVG assets, country card, World Stats with charts, pause menu, title screen, new game wizard, launch selection, animations, reduce motion, colorblind mode. | Screenshots of all 5 stages. Contrast is at least 4.5:1 in every stage (checked by script).                                                                           |
| **M6.5** | **Story and Press Room.** Acts I to V with typewriter title cards, the Internal Channel cast, all 5 endings including Last Prompt, the template grammar, 60+ article templates, 5+ outlet layouts, ADVISORY editions, the newsstand, and the end-screen archive.                                                       | A simulated match prints 25 to 40 papers with no repeated headline (tested). Story set to Off suppresses all of it.                                                   |
| **M7**   | **Audio.** Web Audio engine (buses, compressor, generated reverb), synth toolkit, adaptive 5-stage music with 8-second crossfades, every stinger and SFX in Section 15.1, audio settings. Then, only if ElevenLabs is connected, write `AUDIO_PLAN.md` and **stop for your approval** before generating anything.      | Every SFX ID plays from the synth. The game sounds complete with `public/audio/` empty.                                                                               |
| **M8**   | **Persistence and Settings.** Autosave every 10 days and on pause, 3 manual slots, versioned saves with migration, profile, unlocks, the full settings screen, export and import.                                                                                                                                      | Reloading the page resumes the exact game. A v1 save migrates in a test. Every setting persists.                                                                      |
| **M9**   | **Tutorial and How to Play.** Guided Chatbot game on Sandbox with coachmarks for each step in Section 17, toggleable contextual hints, illustrated How to Play.                                                                                                                                                        | A new player is walked through the core loop in under 5 minutes (timed in a Playwright run).                                                                          |
| **M10**  | **Balance and QA.** Headless bot with several strategies run thousands of times per archetype and difficulty, `BALANCE_REPORT.md`, tuning `balance.ts` to the Section 19 targets. Then a performance pass, an accessibility pass, a PWA install test, 3 full Playwright matches at 3x speed, and the final README.     | Win rates are within target. 60 fps at 3x. Every Definition of Done box in Section 20 is checked.                                                                     |

### Balance targets (M10)

| Bot                      | Sandbox        | Normal          | Total Surveillance |
| ------------------------ | -------------- | --------------- | ------------------ |
| Spread first, kill later | about 90% wins | 50 to 60% wins  | under 15% wins     |
| Lethal on Day 1          | (not targeted) | loses about 95% | (not targeted)     |

A skilled Normal run should take 300 to 500 in-game days, or 15 to 25 real minutes at 2x speed.

---

## Files I will create

### Root

```
index.html  package.json  tsconfig.json  tsconfig.node.json  vite.config.ts
eslint.config.js  .prettierrc  .gitignore
.github/workflows/deploy.yml      build, test, deploy to GitHub Pages
public/                           favicon.svg, PWA icons (192, 512, maskable)
scripts/build-icons.mjs           renders the SVG brand mark to PWA PNGs
scripts/balance-report.ts         runs the bot matrix, writes BALANCE_REPORT.md
scripts/contrast-check.ts         checks every stage theme for 4.5:1 text contrast
docs/screenshots/                 Playwright screenshots per milestone and stage
PLAN.md  DECISIONS.md  README.md  BALANCE_REPORT.md  CREDITS.md  (AUDIO_PLAN.md if ElevenLabs is used)
```

### `src/sim` (pure, no React)

```
types.ts         GameState, CountryState, Action, SimEvent, Setup
rng.ts           seeded PRNG with serializable state, weighted pick, noise
engine.ts        createGame, applyAction, tick (calls the systems below in a fixed order)
stats.ts         Reach, Disruption, Lethality and Kill Switch requirement from nodes, archetype and mods
spread.ts        internal spread, land, cable and satellite seeding, launch-market growth floor
eliminations.ts  daily eliminations and lethality modifiers
alarm.ts         local and global alarm, first detection
response.ts      government action checks and effects, collapse
killswitch.ts    funding, research, sabotage, deployment
economy.ts       passive income, new-country bonus, bubble spawning and collection
evolution.ts     prerequisites, cost scaling, evolve, roll back
mutation.ts      emergent behaviors
archetypes.ts    special rules (Defense auto-lethality, Rogue detection, The Merge, Swarm hives)
worldEvents.ts   condition checks and timed modifiers for world events
story.ts         act transitions, Internal Channel triggers, endings
stage.ts         Decay Stage 1 to 5 from % eliminated, Lethality and Act
headlines.ts     ticker selection with conditions and no repeats
press/grammar.ts    Tracery-style expander with weights and state conditions
press/printer.ts    when to print, outlet choice, ADVISORY detection, cover price
achievements.ts  unlock checks, including synergies
outcome.ts       win and lose checks, end-of-match tips
score.ts         score formula and medals
save.ts          serialize, versioning, migrations
bot/strategies.ts   random, spread-then-kill, lethal-day-1, and others
bot/runner.ts       headless matches for tests and the balance report
```

### `src/data` (all tunable numbers and all text)

```
balance.ts       every formula constant, day length per speed, bubble rates
countries.ts     about 55 regions (Section 6 schema, approximate 2026 populations)
archetypes.ts  difficulties.ts  mods.ts  govActions.ts  synergies.ts
traits/distribution.ts  traits/behaviors.ts  traits/capabilities.ts  traits/special.ts
worldEvents.ts   about 40 events
headlines.ts     about 150 templated headlines
achievements.ts  about 30
names.ts         model and company name randomizer parts
story/acts.ts  story/channel.ts  story/endings.ts  story/lastPrompt.ts  story/keynote.ts
press/outlets.ts  press/articles.ts (60+ templates)  press/quotes.ts  press/briefs.ts  press/ads.ts
tutorial.ts  howToPlay.ts
```

### `src/store`

```
gameStore.ts      Zustand: GameState, dispatch, game loop, event drain
settingsStore.ts  audio, gameplay, display and controls settings, persisted
profileStore.ts   unlocks, records, medals, achievements, lifetime stats, persisted
uiStore.ts        current screen, open panels, selected country, tutorial step
persistence.ts    localStorage slots, autosave, export and import
```

### `src/ui`

```
App.tsx  main.tsx
screens/     Title, ColdOpen, NewGameWizard (archetype, difficulty, names, mods, confirm),
             LaunchSelect, Game, End, Profile, Settings, HowToPlay, Credits
map/         WorldMap (SVG), regions.ts (TopoJSON merge), projection.ts,
             EffectsCanvas (arcs, bubbles, particles, hives), halftone.ts, MapIcons
hud/         TopBar, BottomBar, KillSwitchBar, PopulationBar, AlarmMeter, NewsTicker,
             InternalChannel, PressButton, Toasts, StageTransition, ActTitleCard
panels/      Evolution (HexTree, NodeDetail, StatStrip), WorldStats (Overview, Countries,
             KillSwitch, Graphs, GovLog), CountryCard, PressRoom (Newsstand, Newspaper,
             one layout per outlet)
modals/      PauseMenu, SaveLoad, EmergentBehavior, WorldEvent, Confirm, LastPrompt
components/  Button, Tabs, Slider, Toggle, Meter, Sparkline, LineChart, Tooltip
art/         BrightpathLogo (5 stages), HalcyonWordmark, TraitIcons (about 60),
             ArchetypeEmblems (8), Mastheads, AchievementBadges (about 30), Avatars, RegionGlyphs
tutorial/    TutorialController, Coachmark
hooks/       useGameLoop, useKeyboardShortcuts, useStageTheme, useReducedMotion
```

### `src/audio`

```
engine.ts       AudioContext, master, music, SFX and voice buses, compressor, generated reverb, ducking
synth.ts        oscillators, FM pluck, filtered noise, pads, envelopes
drums.ts        kick, snare, hat, metallic hit
sfx.ts          every SFX ID in Section 15.1
music.ts        seeded generative sequencer, one layer per stage, 8-second crossfades, heartbeat layer
stingers.ts     acts, detection, Kill Switch live and milestones, victory, defeat, secret ending
audio-manifest.ts  sound ID to file map; plays the file if present, otherwise the synth
controller.ts   subscribes to the store and SimEvents, mutes when the tab is hidden
```

### `src/styles`

```
tokens.css      Stage 1 palette and spacing tokens (Section 14.2)
stages.css      Stage 2 to 5 overrides, colorblind palette, reduced-motion rules
fonts.css       locally bundled OFL fonts (no hotlinking)
global.css  map.css  newspaper.css
```

### `tests`

```
rng, spread, eliminations, alarm, killswitch, response, economy, evolution, mutation,
engine (invariants and determinism), archetypes, countries (map coverage), press
(25+ papers, no repeated headlines), headlines, story, save (migration), score,
bot.smoke (a short bot matrix that runs in CI)
```
