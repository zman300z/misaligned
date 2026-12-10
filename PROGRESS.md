# MISALIGNED: progress

Updated after every milestone. The plan is in `SPEC.md` (the full spec) and `SPEC_ADDENDUM.md` (Zach's addendum, which adds to the spec and wins where they conflict). Choices the spec left open are in `DECISIONS.md`.

## Done

| Milestone | What it added                                                                                                                                                                                                                                                                                                                                                                | Screenshots              |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| M0        | Vite + React + TypeScript scaffold, tests, lint, GitHub Pages deploy                                                                                                                                                                                                                                                                                                         | `docs/screenshots/m0-*`  |
| M1        | Interactive world map, 60 regions, Country Cards                                                                                                                                                                                                                                                                                                                             | `docs/screenshots/m1-*`  |
| M2        | Pure simulation: spread, land/cable/satellite crossings, eliminations                                                                                                                                                                                                                                                                                                        | `docs/screenshots/m2-*`  |
| M3        | COMPUTE economy, bubbles, the three evolution trees                                                                                                                                                                                                                                                                                                                          | `docs/screenshots/m3-*`  |
| M4        | Humanity responds: alarm, detection, Kill Switch research and deployment, 12 government actions, collapse, leaks, win/lose, end screens with replay graph and score                                                                                                                                                                                                          | `docs/screenshots/m4-*`  |
| Map       | Map dragging (addendum): drag at every zoom with momentum, seamless wrap-around, vertical clamp, zoom to cursor, double-click, pinch                                                                                                                                                                                                                                         | `docs/screenshots/map-*` |
| M5        | 8 archetypes with their own rules (Sabotage tree, The Merge, drone hives, Safety Constraints), 4 difficulties, 15 mods, emergent behaviors, 42 world events, 8 synergies, 30 achievements, profile with unlocks, new-game wizard                                                                                                                                             | `docs/screenshots/m5-*`  |
| M6        | Five Decay Stages with "Update installing…" transitions, Brightpath logos, printed map (halftone, border flood, veins, fog), the eerie layer with Unease (grain, vignette, flicker, subliminal frames, whispers, ghost cursor), pause menu, World stats, emblems, badges, PWA icons, phone layout                                                                            | `docs/screenshots/m6-*`  |
| M6.5      | Story in five Acts with flickering title cards, the Memo leak, the Internal Channel (Margot, Teo, Jules and HALCYON), closing words for every ending, the Last Prompt, and the Press Room: 68 article templates plus the final pages, across five outlets, 31 to 42 papers a match, ADVISORY warnings, decaying late papers, clickable country names, the end-screen archive | `docs/screenshots/m65-*` |
| M7        | Full synth audio: a generative score for each Decay Stage (composed from the match seed, crossfading between stages, muffled when paused, with a heartbeat that keeps time with the map), 30 SFX, 11 stingers, HALCYON's hum and the eerie buzz and whisper, a mixer with mute (HUD button and V), and `AUDIO_PLAN.md` for the optional ElevenLabs pass (not generated)      | `docs/screenshots/m7-*`  |

## In progress

- M8: saves, profile, full settings, colorblind mode.

## Next

1. M8: saves, profile, full settings, colorblind mode
2. M9: tutorial and How to Play
3. M10: balance bot, QA pass, README
4. `MORNING_REPORT.md`

## Known bugs and rough edges

- On a phone the HUD now fits (top bar wraps to two rows, meters stack), but the dev-only strip still covers part of the bottom bar. Full QA on phones is in M10.

- Balance is second-pass. A careful bot wins every Normal match with 7 of 8 archetypes, 2 of 6 as Defense, 4 of 6 on Scrutinized and none on Total Surveillance (DECISIONS 77, 84). Total Surveillance may be too hard, and a stealthy Enterprise Copilot can take 1,000+ days to finish off poor regions. Both get checked in M10 with the naive-bot target.
- The dev strip (Reach, Lethality, COMPUTE, Step day, Alarm, Kill Switch, Cull buttons) shows in dev builds only.

## Needs Zach

- Approve `AUDIO_PLAN.md` (written in M7) before any ElevenLabs audio is generated. The game is complete without it: every sound is synthesized.
