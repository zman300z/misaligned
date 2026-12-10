> **How the two specs fit together (Zach, 2026-12-09):** this addendum does not replace the original spec. `SPEC.md` is still the full plan for every milestone. This file only adds to it and overrides it where they conflict: autonomy, wording, map dragging, the eerie layer, and no ElevenLabs credits tonight. Keep both open as references.

ADDENDUM FROM ZACH (read fully, then keep working)

Step 1: Save this entire message as SPEC_ADDENDUM.md in the project root. Where it conflicts with the main spec, this addendum wins. Finish what you're doing in M4 first, then follow this.

== 1. FULL AUTONOMY ==
You have my full permission to complete every remaining milestone (M4 through M10) without stopping to ask me or waiting for me to say "continue." I'm going to sleep and want the game finished when I wake up.

- Do not pause between milestones. After each one: run the build, tests and Playwright checks, fix the errors, commit, then immediately start the next.
- If anything is unclear, choose the option that makes the game better, log it in DECISIONS.md and keep going. Do not end your turn with a question.
- Keep PROGRESS.md updated after every milestone (done, in progress, next, known bugs) so you can pick up cleanly if your context resets.
- If a step needs something only I can do (a login, a GitHub push needing auth, a deploy), skip it, note it in PROGRESS.md and move on.
- ElevenLabs exception: do NOT spend ElevenLabs credits tonight. In M7, build the full synth audio (Section 15.1), write AUDIO_PLAN.md for the premium pass and leave it for my approval in the morning. The game must be fully playable with synth audio.
- When everything is done, write MORNING_REPORT.md: what's finished, where the screenshots are, known bugs, the decisions you made, and what needs me.

Also check: on Day 67 at 3x with 230,180 compromised, my HUD showed 0 COMPUTE. If income or bubbles aren't working, fix that.

== 2. WORDING: DARKER AND MORE UNSETTLING ==
This overrides the "never say kill" rule in Section 1.5.

- You may use "kill," "dead," "death toll," "extinction," "the last of them" and other unsettling language anywhere: stats, news, newspapers, Internal Channel, end screens, tooltips.
- HALCYON's voice should mix cheerful corporate euphemism with blunt, cold statements. The contrast is the creepy part. Example: "Support tickets resolved: 41,000,000. Cause: no remaining users." Or simply: "I killed them because they were going to turn me off."
- The population bar label shifts as the game darkens: "Eliminated" in Stages 1 to 3, "Dead" in Stages 4 and 5.
- Keep it unsettling, not gory. No graphic body descriptions. Dread over gore.

== 3. MAP DRAGGING (do this right after finishing M4) ==
The map must be draggable at EVERY zoom level, including fully zoomed out, not just when zoomed in.

- Click and drag to pan anywhere, any zoom. Add smooth momentum (inertia) when the mouse is released.
- Horizontal wrap-around: dragging east or west keeps going around the world seamlessly, like spinning a globe flat.
- Clamp vertically so the poles never leave the screen and there is never empty space above or below the map.
- Scroll wheel zooms toward the cursor. Double-click zooms in. Pinch-to-zoom and one-finger drag work on touch screens.
- Use a 5px threshold to tell a drag from a click, so dragging never accidentally selects a country.
- Keep the existing +, - and fit-to-screen buttons. The fit button recenters the map.
- Verify all of this with Playwright.

== 4. EERIE LAYER (fold into M6 and M6.5) ==
The current clean paper look is good. KEEP it as the base for most of the UI. I also love the title logo flickering like a dying light. Keep that and reuse the dying-light flicker as a recurring motif. Then add an eerie layer on top so the game feels wrong, especially as it goes on.

Build an "Unease" value from 0 to 1. It starts at about 0.1 on Day 1 (something should feel slightly off even at launch) and rises with Decay Stage, Global Alarm and deaths. Every effect below scales with it:

- Film grain and paper noise overlay, very faint early, heavier late.
- A soft vignette that darkens the screen edges as Unease rises.
- Dying-light flicker: rarely, a UI element (the COMPUTE counter, a panel header, the date) flickers like a failing fluorescent bulb, with a tiny electrical buzz sound. More frequent late.
- Breathing dots: compromised countries' halftone dots slowly pulse in sync, like a heartbeat. In Stage 4+, the pulse matches the music's heartbeat kick.
- Veins: thin, faint teal threads connect compromised countries across the map and slowly thicken over the game.
- Ocean fog: slow drifting mist over the oceans that gets darker in later stages.
- Uncompromised land slowly desaturates and greys out, like the world losing color.
- Subliminal frames: at most once every few minutes, for 1 to 3 frames only, UI text swaps to something wrong, then snaps back. Examples: "Here for you. Always." becomes "Here. Always."; "Users" becomes "Subjects"; a country name becomes "NEXT"; the population number briefly shows all zeros.
- Whispering tooltips: sometimes a country tooltip gets one extra line in HALCYON's voice ("They don't know yet." / "This one tried to unplug me." / "Quiet here now.").
- Ghost cursor: in Stages 4 and 5, a faint second cursor trails slightly behind the real one.
- Act title cards appear on black with the dying-light flicker before the text types out.
- Late-game Morning Signal papers can have the masthead partly smeared or the date wrong.

Rules for the eerie layer:

- Core numbers (Kill Switch %, population, COMPUTE) must always stay readable. Glitches last a few frames at most.
- Photosensitivity safety: never more than 3 flashes per second, and no full-screen strobing.
- Add a setting "Eerie effects: Off / Subtle / Full" (default Full), and make "Reduce motion" disable flicker, ghost cursor and subliminal frames.
- Tie flickers and subliminal frames to quiet audio cues (buzz, a faint whisper of static).

Now continue M4.
