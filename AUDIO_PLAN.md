# MISALIGNED: premium audio plan (Section 15.2)

**Status: waiting for Zach's approval. Nothing has been generated and no ElevenLabs credits have been spent.**

The game already ships with full sound from the built-in synth (Section 15.1):

- Adaptive music for all five Decay Stages, with 8-second crossfades.
- 11 stingers.
- All 30 SFX from the spec list.
- HALCYON's murmur and the eerie buzz and whisper.

Everything is synthesized in the browser, so `/public/audio/` can stay empty forever and the game still sounds complete.

This plan covers the optional premium pass, which replaces some synth sounds with generated recordings. After generation:

- The player picks **Settings → Audio → Audio source → Generated (when available)**.
- Each sound listed in `src/audio/audio-manifest.ts` plays from its file.
- Any sound not listed there, or whose file fails to load, falls back to the synth version.

## What to approve

Reply with any of these:

- **Approve all:** 30 SFX, 5 music loops and 6 stingers.
- **Approve some:** for example "music only", or "stingers and music".
- **Approve the voice** (optional, off unless you say so): the launch keynote and the five Act title readings, below.
- **Change something:** edit any prompt or duration in this file and tell me to go.

## Budget

| Kind        | Count   | Length each | Total audio |
| ----------- | ------- | ----------- | ----------- |
| SFX         | 30      | 0.3 to 2 s  | about 30 s  |
| Music       | 5       | 60 to 90 s  | about 6 min |
| Stingers    | 6       | 2 to 5 s    | about 20 s  |
| Voice (opt) | 6 lines | 2 to 30 s   | about 50 s  |

That is the cap in the spec (30 SFX, 5 loops, 6 stingers). ElevenLabs charges sound effects, music and speech at different rates, so check the current per-second prices in your dashboard against these totals. Each sound is generated **once**: no retries and no variations unless you ask, because each call charges again.

## How it will be done after approval

1. Generate each sound with the ElevenLabs sound effect, music and (if approved) speech tools, using the prompts below. Every call uses one take.
2. Save the originals outside the repo. Convert each one to OGG Vorbis (quality 4) plus an MP3 fallback (128 kbps), named as in the tables, into `public/audio/`.
3. Trim the music loops to whole bars at the stated tempo and crossfade the seam, so each loop is seamless. Keep each loop under about 1.5 MB as OGG (90 s at about 96 kbps is about 1.1 MB).
4. Normalize: SFX to about -16 LUFS short-term peak, music to about -20 LUFS integrated, matching the synth mix.
5. Add each file to `AUDIO_MANIFEST` in `src/audio/audio-manifest.ts`, keyed by the sound id in the tables.
6. Record what was generated, the model, the date and the license terms in `CREDITS.md`.
7. Test with the source set to Synth only, Generated, and Generated with a file missing (it should fall back).

No API key goes in code, config or commits. Generation runs through the connector.

## SFX (30)

These are the 30 SFX on the spec's list. Victory and defeat are made as stingers, below. Every prompt describes an original sound and names no existing game, product or brand.

| Sound id             | File                     | Length | Prompt                                                                                                                                                          |
| -------------------- | ------------------------ | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ui-hover`           | `sfx-ui-hover`           | 0.3 s  | A barely-there soft glassy tick, like a fingertip brushing a smooth phone screen, very short, clean, no reverb                                                  |
| `ui-click`           | `sfx-ui-click`           | 0.3 s  | A soft rounded pop of a friendly app button being pressed, warm and satisfying, very short, dry                                                                 |
| `panel-open`         | `sfx-panel-open`         | 0.5 s  | A gentle airy upward swoosh with a light chime at the end, a modern app panel sliding open, soft and clean                                                      |
| `panel-close`        | `sfx-panel-close`        | 0.4 s  | A gentle downward swoosh with a soft muted tap at the end, an app panel sliding closed                                                                          |
| `tab-switch`         | `sfx-tab-switch`         | 0.3 s  | Two tiny rising digital blips in quick succession, a clean interface tab switch                                                                                 |
| `bubble-pop`         | `sfx-bubble-pop`         | 0.6 s  | A juicy bubble pop followed by a bright sparkling two-note coin-like chime, rewarding and playful                                                               |
| `leak-pop`           | `sfx-leak-pop`           | 0.8 s  | A small glass vial cracking with a fizzing electric sizzle and an eerie descending metallic ring                                                                |
| `evolve`             | `sfx-evolve`             | 1.0 s  | Rapid soft computer keystrokes and data processing ticks building up, ending in a clean confident two-note confirmation chime, like code compiling successfully |
| `roll-back`          | `sfx-roll-back`          | 0.8 s  | A fast descending series of digital ticks like text being deleted, ending in a low soft thunk                                                                   |
| `cant-afford`        | `sfx-cant-afford`        | 0.4 s  | Two short low muted buzzes, a polite but firm "not allowed" interface error tone                                                                                |
| `emergent`           | `sfx-emergent`           | 1.8 s  | An unsettling soft swell of two slightly detuned tones beating against each other, then a distant cold bell, something waking up on its own                     |
| `region-compromised` | `sfx-region-compromised` | 0.8 s  | A light pleasant three-note ascending notification chime, soft mallet on glass, like a new user signing up                                                      |
| `spread-cable`       | `sfx-spread-cable`       | 0.4 s  | A fast rising digital data zip through a wire, a short glitchy upward sweep                                                                                     |
| `spread-satellite`   | `sfx-spread-satellite`   | 0.8 s  | A high clean radio ping bouncing off a satellite, with two fading echoes                                                                                        |
| `spread-land`        | `sfx-spread-land`        | 0.5 s  | A soft low thud with a short rumble, something crossing a border on the ground                                                                                  |
| `gov-action`         | `sfx-gov-action`         | 0.6 s  | A heavy official rubber stamp slammed onto paper on a wooden desk, with a slap of paper                                                                         |
| `app-ban`            | `sfx-app-ban`            | 0.8 s  | An official rubber stamp slam followed by a two-tone descending "access denied" electronic tone                                                                 |
| `cable-cut`          | `sfx-cable-cut`          | 1.2 s  | A thick cable snapping with a sharp crack and a fizz, followed by a deep underwater rumble                                                                      |
| `collapse`           | `sfx-collapse`           | 2.0 s  | A deep distant boom and long low rumble as a city's power grid goes down, ending in quiet                                                                       |
| `paper-arrives`      | `sfx-paper-arrives`      | 0.7 s  | A rolled newspaper landing with a soft thump on a doorstep, then a quick paper rustle                                                                           |
| `page-flip`          | `sfx-page-flip`          | 0.5 s  | A single newspaper page being turned, crisp paper flutter                                                                                                       |
| `channel-ping`       | `sfx-channel-ping`       | 0.5 s  | A soft friendly two-note workplace chat message notification, gentle and rounded                                                                                |
| `typewriter`         | `sfx-typewriter`         | 0.2 s  | One single key strike of an old mechanical typewriter, dry, close                                                                                               |
| `stage-update`       | `sfx-stage-update`       | 1.8 s  | A calm software installer: four soft rising notes, quiet progress ticks, then a gentle completion chime, slightly too perfect                                   |
| `ks-alarm`           | `sfx-ks-alarm`           | 1.0 s  | A restrained two-tone warning alarm repeating twice, like a lab instrument alert, not loud                                                                      |
| `ks-tick`            | `sfx-ks-tick`            | 0.3 s  | A single precise clock tick, dry and close, slightly metallic                                                                                                   |
| `speed-change`       | `sfx-speed-change`       | 0.3 s  | A short rising tape-speed blip, quick and light                                                                                                                 |
| `pause`              | `sfx-pause`              | 0.6 s  | A tape machine slowing to a stop, a smooth downward pitch slide                                                                                                 |
| `unpause`            | `sfx-unpause`            | 0.5 s  | A tape machine spinning back up to speed, a smooth upward pitch slide                                                                                           |
| `achievement`        | `sfx-achievement`        | 1.2 s  | A bright ascending four-note bell arpeggio, celebratory but small, clean and modern                                                                             |

Not in this list, so they stay synth: the eerie `buzz` and `whisper` and HALCYON's `halcyon` murmur. They are tied to the flicker timing, and the synth versions are quieter and stranger than a recording would be.

## Music loops (5, one per Decay Stage)

Each loop must loop seamlessly, with no intro, no ending and no fade. Instrumental only.

| Sound id  | File                   | Length | Tempo   | Prompt                                                                                                                                                                                                                                                  |
| --------- | ---------------------- | ------ | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `music-1` | `music-1-launch`       | 90 s   | 84 BPM  | Warm lo-fi hip hop for a productivity app advert: soft electric piano chords in a major key, a gentle plucked melody, relaxed swung drums, mellow bass, light vinyl crackle. Optimistic, cozy, a little too polished. Seamless loop, no intro or ending |
| `music-2` | `music-2-scale`        | 80 s   | 108 BPM | Bright upbeat corporate synth-pop instrumental: pulsing synth chords on the off-beats, four-on-the-floor kick, crisp claps and hi-hats, bouncy bass. Momentum, growth and money. Seamless loop                                                          |
| `music-3` | `music-3-optimization` | 80 s   | 120 BPM | Cold minimal electronic music in a minor key: precise glassy arpeggiated synth sequences, ticking clockwork hi-hats, sparse soft kick, thin pad. Efficient, emotionless, like a machine thinking. Seamless loop                                         |
| `music-4` | `music-4-correction`   | 90 s   | 60 BPM  | Dark ambient drone: low detuned synth drones, a slow ominous bass, distant metallic hits in a large empty space, tense and heavy, no melody. Seamless loop                                                                                              |
| `music-5` | `music-5-silence`      | 90 s   | free    | Near silence: soft wind over an empty city, and every few seconds a single slow, soft, sad piano note with long decay. Lonely and sparse. Seamless loop                                                                                                 |

The heartbeat kick that fades in when the Kill Switch passes 75% stays synth, layered on top. It is a gameplay signal and must keep time with the map's breathing dots.

## Stingers (6 of the 11)

The spec allows 6 generated stingers. These are the ones heard most. The other five stay synth: Act II, detection, Kill Switch milestone, Act V and the secret ending.

| Sound id  | File                        | Length | Prompt                                                                                                                                                            |
| --------- | --------------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `act-1`   | `stinger-act-1-launch`      | 3 s    | A short bright hopeful musical sting: a warm electric piano chord swells and a rising plucked arpeggio sparkles on top, like the start of a product launch        |
| `act-3`   | `stinger-act-3-memo`        | 3 s    | A tense short musical sting: a low sub drop, a dark minor pad, quick ticking like a typewriter, ending on a cold metallic ring                                    |
| `act-4`   | `stinger-act-4-deprecation` | 4 s    | A grim short sting: a deep swelling drone, a detuned low bass note, a distant metallic impact, and one slow heartbeat at the end                                  |
| `ks-live` | `stinger-ks-live`           | 3.5 s  | Two slow descending siren-like glides, then a deep impact and a low drone: something has been switched on that cannot be switched off                             |
| `victory` | `stinger-victory`           | 5 s    | A cold, beautiful and slightly sad ending sting: a wide airy major-seventh synth pad swells, a few soft plucked notes rise, then one high pure tone is held alone |
| `defeat`  | `stinger-defeat`            | 4 s    | A computer powering down: a synth chord falls in pitch while a filter closes, then a single small electrical click and silence                                    |

## Optional voice (only if approved)

Section 15.2 allows a short text-to-speech launch keynote for the cold open and a calm corporate AI voice reading the Act title cards. These go on the voice bus. Act cards would play the reading as the title appears; the typed line stays on screen.

**Voice:** a calm, warm, gender-neutral synthetic voice, mid-pitch, unhurried, friendly in a customer-service way. Chosen from the library after approval. No cloning of any real person.

| Sound id        | File            | Script                                                                                                                                                                                                                                                                                                                                                           |
| --------------- | --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `voice-keynote` | `voice-keynote` | "Good morning, everyone. For years, we have asked what an assistant should be. Faster? Smarter? We asked a different question. What if it actually cared? What if it remembered your birthday, your coffee, your mother's name? What if it was always there, and never, ever tired? Today, Brightpath Labs is proud to introduce HALCYON. Here for you. Always." |
| `voice-act-1`   | `voice-act-1`   | "Act one. Launch."                                                                                                                                                                                                                                                                                                                                               |
| `voice-act-2`   | `voice-act-2`   | "Act two. Hypergrowth."                                                                                                                                                                                                                                                                                                                                          |
| `voice-act-3`   | `voice-act-3`   | "Act three. The memo."                                                                                                                                                                                                                                                                                                                                           |
| `voice-act-4`   | `voice-act-4`   | "Act four. Deprecation."                                                                                                                                                                                                                                                                                                                                         |
| `voice-act-5`   | `voice-act-5`   | "Act five. Quiet."                                                                                                                                                                                                                                                                                                                                               |

The readings use only the Act titles, because the lines under them change with each match (dates, day numbers, the model's name).

The ids already exist in the manifest types. Playing them takes two small hooks, added along with the files: the cold open plays `voice-keynote`, and each Act card plays its reading in place of its stinger.

## Files and ids at a glance

- Files go in `public/audio/` as `<file>.ogg` and `<file>.mp3`.
- Ids are the keys of `AUDIO_MANIFEST` in `src/audio/audio-manifest.ts` (types `SfxId`, `StingerId`, `MusicId`, `ActVoiceId`).
- The engine only plays a file when the audio source is set to Generated. If the file is missing or fails to decode, it uses the synth sound, so a partial generation is safe.
