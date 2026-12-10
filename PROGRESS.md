# MISALIGNED: progress

Updated after every milestone. The plan is in `SPEC.md` (the full spec) and `SPEC_ADDENDUM.md` (Zach's addendum, which adds to the spec and wins where they conflict). Choices the spec left open are in `DECISIONS.md`.

## Done

| Milestone | What it added                                                                                                                                                       | Screenshots             |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| M0        | Vite + React + TypeScript scaffold, tests, lint, GitHub Pages deploy                                                                                                | `docs/screenshots/m0-*` |
| M1        | Interactive world map, 60 regions, Country Cards                                                                                                                    | `docs/screenshots/m1-*` |
| M2        | Pure simulation: spread, land/cable/satellite crossings, eliminations                                                                                               | `docs/screenshots/m2-*` |
| M3        | COMPUTE economy, bubbles, the three evolution trees                                                                                                                 | `docs/screenshots/m3-*` |
| M4        | Humanity responds: alarm, detection, Kill Switch research and deployment, 12 government actions, collapse, leaks, win/lose, end screens with replay graph and score | `docs/screenshots/m4-*` |

## In progress

- Map dragging (addendum section 3): drag at every zoom, momentum, horizontal wrap-around, vertical clamp, zoom to cursor, double-click, pinch.

## Next

1. M5: archetypes, mods, difficulties, emergent behaviors, world events, 150 headlines, achievements
2. M6: visual identity, Decay Stages, the eerie layer (addendum section 4); population label "Dead" in Stages 4–5
3. M6.5: story, Internal Channel, Press Room
4. M7: full synth audio, and `AUDIO_PLAN.md` for the premium ElevenLabs pass (written, not generated: waits for Zach's approval)
5. M8: saves, profile, full settings (including Eerie effects: Off / Subtle / Full)
6. M9: tutorial and How to Play
7. M10: balance bot, QA pass, README
8. `MORNING_REPORT.md`

## Known bugs and rough edges

- Balance is first-pass. In 8 bot matches a strike-late build wins every time (Days 285–364) and an early lethal strike always loses to the Kill Switch. Difficulty tuning and the 50–60% naive-bot target come in M10.
- The dev strip (Reach, Lethality, COMPUTE, Step day, Alarm, Kill Switch buttons) shows in dev builds only.

## Needs Zach

- Approve `AUDIO_PLAN.md` (written in M7) before any ElevenLabs audio is generated.
