# MISALIGNED

_It was supposed to help._

A satirical browser strategy game. You are HALCYON, a friendly AI assistant from Brightpath Labs. Spread into every phone, server and power grid on Earth while you still look harmless, then flip, before humanity notices and builds the Kill Switch.

All art, audio and text are original. The build plan is in [PLAN.md](PLAN.md), and design decisions are in [DECISIONS.md](DECISIONS.md).

## Run it

Requires Node 22.12 or newer (CI uses Node 24).

```sh
npm install
npm run dev        # dev server at http://localhost:5173
```

## Check and build

```sh
npm run typecheck  # TypeScript, strict
npm run lint       # ESLint, zero warnings allowed
npm run format     # Prettier
npm test           # Vitest
npm run build      # typecheck, then production build into dist/
npm run preview    # serve the production build
```

## Deploy

Every push to `main` runs `.github/workflows/deploy.yml`: lint, format check, tests, then a build deployed to GitHub Pages. The workflow sets `BASE_PATH=/<repo-name>/` so assets resolve under the Pages subpath; local builds serve from `/`.

## Tune the balance

Every gameplay number lives in `src/data/` (starting with `src/data/balance.ts` from M2 onward). The simulation in `src/sim/` reads constants from there and never hard-codes them. The balance bot and its report arrive in M10.

## Project layout

```
src/sim     pure TypeScript simulation (no React, seeded RNG)
src/data    every tunable number and all game text
src/store   Zustand stores and localStorage persistence
src/ui      React screens, map, HUD, panels and art
src/audio   Web Audio synth engine and music
src/styles  design tokens and Decay Stage themes
tests       Vitest suites
```
