# Decisions

Where the spec was unclear or a connector was missing, this file records the choice made and why. Newest entries go at the bottom of each section.

## Connectors (checked 2026-12-09)

| Connector      | Status                                                                                                                                                                                                          | What I'll do                                                                                                                                                                     |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Playwright MCP | Connected                                                                                                                                                                                                       | Use it after every milestone as the spec describes, saving screenshots to `docs/screenshots/`.                                                                                   |
| Context7       | **Not connected**                                                                                                                                                                                               | Read the installed packages' type definitions and READMEs in `node_modules`, and fetch the official docs pages when I need more. I won't code these libraries from memory alone. |
| ElevenLabs     | **Partly connected.** The `elevenlabs` server needs sign-in through `/mcp`. A separate ElevenLabs creative connector is connected and can generate speech, and possibly sound and music through its flow tools. | Nothing until M7. At M7 I'll check which tools work, write `AUDIO_PLAN.md`, and wait for your approval before generating anything. The synth layer ships regardless.             |
| GitHub         | No MCP server. The `gh` CLI is installed and signed in.                                                                                                                                                         | Use `gh` to create the repo, push after each milestone, and enable Pages.                                                                                                        |

## Spec clarifications

1. **Milestones are in Section 19.** Section 0 says the milestone list is in Section 17, but Section 17 is the Tutorial. PLAN.md follows Section 19 (M0 to M10, including M6.5).
2. **Calendar date.** The spec asks for a date "starting today" but also sets the story in 2031. The game starts on today's month and day in the year 2031, so it satisfies both.
3. **React 18 is pinned** as the spec requires, even though React 19 is current. Other libraries get versions compatible with React 18.
4. **Fonts** come from `@fontsource` npm packages (Nunito, Inter, IBM Plex Mono, Playfair Display, Source Serif 4, all OFL). Vite bundles them, so nothing is hotlinked. The final handwritten newspaper page uses Caveat (OFL), also via `@fontsource`.
5. **Bubble lifetime.** The sim spawns bubbles deterministically, while the ~8-second real-time despawn happens in the UI, which then dispatches `expireBubble`. This keeps the sim pure and seed-reproducible, and lets the headless bot use its own collection policy.
6. **Map shapes without an ISO id.** world-atlas has a few shapes with no numeric ISO code (for example Kosovo, Northern Cyprus and Somaliland). They're matched by name and merged into the neighboring region, so no land is left unassigned.
7. **GitHub Pages base path.** Vite's `base` is set from an environment variable in the deploy workflow, so local dev serves from `/` and Pages serves from `/<repo-name>/`.

## M0 decisions

8. **TypeScript 6.0, not 7.** typescript-eslint only supports TypeScript below 6.1, so the project pins TypeScript 6.0.3. Everything else is on the current major: Vite 8, Vitest 5, ESLint 10, Zustand 5, Framer Motion 15, vite-plugin-pwa 2.
9. **Screens are routed through a Zustand store, not URLs.** A game has no use for deep links, and URL routing on GitHub Pages needs 404-redirect tricks. `uiStore` holds the current screen plus a short history for Back. The end screen resets history, so Back never returns to a finished match.
10. **The architecture rule is enforced by lint.** ESLint forbids `src/sim` and `src/data` from importing React, Zustand, Framer Motion or any UI, store or audio code, and from touching `window`, `document`, `localStorage` or `performance`.
11. **Filled teal surfaces use teal-deep.** White text on Halcyon Teal (#0E9F9A) is only 3.3:1, below the spec's 4.5:1 minimum. Buttons and pills with white text use `--brand-strong` (#0A7672, 5.5:1). Plain teal stays for the map halftone, accents and decoration.
12. **Dev-only end-screen shortcuts.** Until M4 adds real win and lose conditions, the game screen shows "End: victory / Kill Switch / burnout" buttons in development builds only (`import.meta.env.DEV`). They are stripped from production builds.
13. **PWA icon.** The manifest uses the SVG mark for now. M6 adds the 192, 512 and maskable PNG icons alongside the final brand assets.
14. **Offline cache skips non-Latin font subsets.** All game text is Latin script, so the service worker precache leaves out Cyrillic, Greek and Vietnamese font files, roughly halving its size (23 files, about 900 KB). Browsers still fetch any subset on demand if needed.

## Environment notes

- **The project lives in a OneDrive-synced folder.** OneDrive can lock files in `node_modules` during `npm install` and builds, causing EPERM errors, and it will try to sync tens of thousands of dependency files. I'll build here as requested. If installs or builds fail on file locks, the fix is to pause OneDrive syncing or move the project to a folder outside OneDrive.
- Toolchain: Node 25.8, npm 11.11, git 2.53, gh 2.105.
- **Vitest 5 lists Node 22, 24 and 26+ as supported, not 25.** It works on Node 25 locally (`npm install` prints an engine warning), and CI runs on Node 24 LTS.
- **Node 25 has a built-in `localStorage`** that prints a warning just from being read without `--localstorage-file`. `src/store/persistence.ts` checks for a browser `window` before touching storage, so tests and the bot never trigger it.
- **`npm audit` reports 4 moderate issues**, all in `glob` and `minimatch` inside vite-plugin-pwa's build-time dependencies (workbox-build). They never ship to players. The suggested `--force` fix would downgrade the PWA plugin, so it's left alone until upstream updates.
- **Git Bash rewrites `/misaligned/`-style paths** in environment variables into Windows paths. When building locally with `BASE_PATH`, use PowerShell or set `MSYS_NO_PATHCONV=1`. CI is unaffected.
