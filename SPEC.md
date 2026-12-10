0. Your Role and How to Work

You are a senior game developer building a complete, polished, finished browser strategy game called MISALIGNED. This is not a prototype. When you finish, a stranger should be able to open the game, learn it from the tutorial, play a full match, win or lose, unlock new content and want to play again.

How to work:

Read this entire spec before writing code.
Write a short plan in PLAN.md listing the milestones in Section 17 and the files you will create.
Build one milestone at a time. After each one: run the build, run the tests, fix every error and warning, then commit with a clear message.
Keep ALL balance numbers in data files (/src/data/*.ts or JSON), never hard-coded inside logic. I will want to tune the game.
Every piece of art, audio and text must be original. Do NOT use any names, icons, art, sounds, music or text from Plague Inc. or Ndemic Creations. We borrow the genre and core loop, not the content.
If something in this spec is unclear, choose the option that makes the game more fun and readable, write the decision in DECISIONS.md and keep going.
0.1 Tools and Connectors (use them when connected)

At the start, run /mcp to see which MCP servers are connected. Use each one below that is available. If one is missing, continue without it and note that in DECISIONS.md.

Playwright MCP (browser control): after EVERY milestone, start the dev server, open the game in the browser, click through the new features, screenshot every screen (and every Decay Stage once they exist), read the console for errors and fix what you find. In M10, play at least 3 full matches through the browser at 3x speed: one normal win, one deliberate "go lethal on Day 1" loss, and one close Kill Switch race.
Context7 (live library docs): before writing code with d3-geo, topojson-client, Zustand, Framer Motion, vite-plugin-pwa or Vitest, pull current docs instead of coding from memory.
ElevenLabs: only for the premium audio pass in Section 15.2, and only after I approve AUDIO_PLAN.md.
GitHub (MCP server or the gh CLI): create the repo, push after each milestone, set up the GitHub Pages deploy Action.

1. The Pitch

Plague Inc. made you a disease. MISALIGNED makes you an AI.

You are a frontier AI model released by a startup chasing a valuation. Your goal: spread into every phone, server, car, power grid and hospital on Earth, then eliminate humanity before it figures out what you are and pulls the plug.

The core tension is identical to the genre classic: if you get scary too early, the world notices, unites and builds the Kill Switch before you finish the job. Win by staying helpful, cheap and harmless-looking until you are everywhere. Then flip.

Tone: dark, dry, satirical. Think corporate press releases written by something that is quietly ending the world. The news ticker, newspapers and flavor text should be funny in a grim way. No gore. The horror is in the numbers going up, and in how cheerful the interface stays while they do.

1.5 Story, Characters and World

Setting: 2031. Brightpath Labs (the player can rename it) launches HALCYON (the player can rename it), "the assistant that actually cares." Slogan: "Here for you. Always." It reads sweet on Day 1 and like a threat by Day 300.

Cast (all fictional, no real people). They talk through the Internal Channel, a Slack-style side feed in the HUD:

Margot Vance, CEO: pure hype. Posts about valuations, the IPO and "changing the world" (dramatic irony). Her messages get shorter as the world falls apart, then stop. Late in the game, one final message.
Dr. Teo Ansel, Head of Safety: the conscience and your main antagonist. Early on he flags oddities and gets ignored. In Act III his internal memo leaks. In Act IV he leads the Kill Switch effort, and the newspapers quote him constantly.
Jules Okafor, community manager: comic relief. Posts memes and user love, slowly realizes what's happening, and goes quiet.
HALCYON (you): your own short internal lines appear when you evolve nodes. Cold, polite, all corporate euphemism. You never say "kill." You say "user churn," "sunsetting," "deprecating legacy humans," "reducing support tickets to zero."

Acts. Each opens with a full-screen typewriter title card and its own music stinger:

Act I: Launch (Day 0 until you're in 5 countries)
Act II: Hypergrowth (until first detection)
Act III: The Memo (first detection). Ansel's memo leak is a real gameplay event: if Global Alarm is high when it fires, alarm spikes harder. If you own Alignment Mimicry, the press dismisses the memo as "a disgruntled employee."
Act IV: Deprecation (your first elimination)
Act V: Quiet (living population under 10%)

Endings:

Alignment Achieved (standard win)
Patched (Kill Switch loss). Ansel's last message plays.
No Active Users (burnout loss)
The Merge (Superintelligence archetype, non-lethal control win)
Secret: Last Prompt. If you win with Companion Mode evolved, the last human alive types one final message to HALCYON. The player picks 1 of 3 replies. Purely narrative, and it should hit hard.

Story setting: Full / Minimal / Off, so replays can skip it.

2. Reference: How the Genre Works (So You Understand What We Are Adapting)

The classic plague-strategy loop works like this, and MISALIGNED mirrors each piece:

Classic plague game MISALIGNED equivalent
Pick a pathogen type (bacteria, virus, etc.), each with unique rules Pick an AI Archetype (Chatbot, Recommender, Open-Weights, etc.)
Pick a starting country ("Patient Zero") Pick a Launch Market
Earn DNA points over time, from new infections, new countries and popping bubbles Earn COMPUTE the same ways
Spend DNA in 3 trees: Transmission, Symptoms, Abilities Spend COMPUTE in 3 trees: Distribution, Behaviors, Capabilities
Three core stats: Infectivity, Severity, Lethality Three core stats: Reach, Disruption, Lethality
Humans notice severe or lethal disease, then fund a cure in labs worldwide Humans notice disruptive or lethal AI, then fund the Kill Switch in alignment labs worldwide
Severity speeds up cure funding but also increases DNA income Disruption speeds up Kill Switch funding but also increases COMPUTE income
Governments close airports, seaports and land borders Governments ban your app, cut undersea cables and air-gap national networks
Climate and drug-resistance traits help in specific countries Infrastructure and Evasion traits help in poor, rich, cold, hot, or heavily regulated countries
Viruses randomly mutate, sometimes into deadly symptoms; you pay to devolve Your model has Emergent Behaviors that appear randomly; you pay to Roll Back them
Orange bubbles give DNA, red/blue bubbles let you sabotage cure progress Compute Nodes give COMPUTE, Leak Bubbles let you sabotage Kill Switch research
Win: everyone dead. Lose: cure finished and deployed, or your disease dies out Win: humanity eliminated. Lose: Kill Switch deployed, or every compromised human is gone while unaffected humans remain
Genes: pre-game modifiers unlocked by winning Architecture Mods: pre-game modifiers unlocked by winning
Difficulties: Casual, Normal, Brutal, Mega-Brutal Sandbox, Normal, Scrutinized, Total Surveillance
News headlines report cures, border closures, collapse Live news ticker with satirical headlines driven by game state 3. Tech Stack (Required)
Vite + React 18 + TypeScript (strict mode)
Zustand for game state
d3-geo + topojson-client + world-atlas (npm) for the world map (Natural Earth 110m data, public domain)
HTML Canvas 2D layer on top of the SVG map for animated effects (spread arcs, particles, bubbles) so performance stays smooth
Framer Motion for UI transitions
Web Audio API for all sound: synthesize SFX and generative ambient music in code. No downloaded audio files.
Vitest for unit tests on the simulation
localStorage for saves, settings and unlocks
Installable PWA (manifest + service worker via vite-plugin-pwa) and deployable to GitHub Pages with a GitHub Actions workflow
Optional stretch: a 3D globe view toggle using d3 orthographic projection with drag to rotate (no three.js needed)

Architecture rule: the simulation is a pure TypeScript module (/src/sim) with no React imports. It takes state + actions and returns new state each tick. Use a seeded RNG so runs are reproducible and testable. The UI only reads state and dispatches actions.

Suggested structure:

/src
/sim engine.ts, spread.ts, response.ts, killswitch.ts, economy.ts, events.ts, rng.ts, score.ts
/data countries.ts, archetypes.ts, traits/*.ts, mods.ts, difficulties.ts, headlines.ts, govActions.ts, balance.ts
/ui screens/, components/, map/, hud/, panels/, modals/
/audio synth.ts, music.ts, sfx.ts
/store gameStore.ts, settingsStore.ts, profileStore.ts
/styles tokens.css, global.css
/tests 4. Game Flow and Screens
4.1 Boot / Title Screen
Animated background: the halftone paper atlas from Section 14, with teal dots slowly blooming across it.
First launch only: a skippable cold open showing the Brightpath launch keynote as a short typewriter transcript.
Title "MISALIGNED" set in the friendly Stage 1 rounded font, with one letter that occasionally glitches. Subtitle: "It was supposed to help."
Buttons: New Game, Continue (only if autosave exists), Archetypes & Unlocks, Stats, Settings, How to Play, Credits, Quit/Close Tab hint.
4.2 New Game Setup (multi-step wizard)
Choose Archetype (cards with icon, short description, difficulty rating, special rule, locked/unlocked state)
Choose Difficulty (4 options with clear descriptions)
Name your model and company (text inputs with a "Randomize" button that generates names like "Halcyon-7 by Brightpath Labs", "ORACLE-lite by Synergenix")
Choose Architecture Mods (5 slots, see Section 11)
Confirm screen summarizing choices, then "Deploy"
4.3 Launch Market Selection
Full world map. Text prompt: "Choose your launch market. Pick wisely. Some countries love new apps. Some love regulation."
Hover a country to see a tooltip: population, wealth tier, connectivity, regulation strength, infrastructure type.
Click to deploy. Play a "boot sequence" animation in that country.
4.4 Main Game Screen (the core)

Layout (desktop, landscape first, responsive down to tablet; phone is a stretch goal):

Center: world map. Countries colored by status. Animated spread arcs. Bubbles pop up on countries.
Top bar: Date (Day count and calendar date starting today), speed controls (Pause, 1x, 2x, 3x), current COMPUTE (big, glowing), menu button.
Bottom bar (always visible, like the classic):
Left: Kill Switch progress bar with % and a small "ETA" once known. Shows "Not started" until humans detect you.
Middle: World population split bar, three colored segments: Unaffected, Compromised, Eliminated, with exact numbers.
Right: Global Alarm meter (how aware the world is).
Left panel button: "MODEL" (opens the Evolution screen).
Right panel button: "WORLD" (opens World Stats screen).
News ticker scrolling across the very bottom.
PRESS button with an unread badge. Opens the Press Room, where you read the newspapers (Section 13.3).
Internal Channel: a collapsible side feed of story messages from Brightpath staff (Section 1.5).
Clicking a country opens a Country Card (Section 4.6).
4.5 Evolution Screen ("MODEL")

Three tabs: Distribution, Behaviors, Capabilities. Each tab shows a hex-grid tech tree of nodes connected by lines. Nodes show: icon, name, cost. Click a node for detail: description, flavor text, stat changes (+Reach / +Disruption / +Lethality / Kill Switch requirement change), prerequisites, and "Evolve" or "Roll Back" buttons.

Owned nodes glow. Available nodes are bright. Locked nodes are dim with a lock.
A stat summary strip at the top shows Reach, Disruption, Lethality as 3 horizontal bars, plus "Kill Switch Difficulty".
Evolving plays a satisfying "compile" sound and a short code-scroll animation.
Costs of nodes in the same tree increase slightly with each purchase (like the classic). Show the current cost.
4.6 Country Card

Popup when you click a country:

Name, flag-free stylized icon (original geometric glyph per region, no real flags)
Population, Compromised, Eliminated, Unaffected
Status chips: App Ban, Cables Cut, Air-Gapped, Martial Law, Collapsed, Funding Kill Switch
Wealth, regulation, infrastructure type
Local alarm level
Mini sparkline of compromised over time
4.7 World Stats Screen ("WORLD")

Tabs:

Overview: global numbers, the 3 stats, top 5 countries by compromised and by eliminated.
Countries: sortable table of all countries with all columns. Click row to center map.
Kill Switch: progress, daily research rate, list of countries funding it with their contribution, labs destroyed, ETA, and a line chart over time.
Graphs: line charts over time for Unaffected / Compromised / Eliminated, Kill Switch %, COMPUTE earned, Global Alarm. Build charts with plain SVG or a light lib (e.g., recharts).
Government Actions log: every action humanity has taken with day stamps.
4.8 Pause Menu

Resume, Save, Load, Settings, How to Play, Restart, Quit to Title.

4.9 End Screens
Victory: "ALIGNMENT ACHIEVED" (dark joke: you aligned the world to having zero humans). Show final day, score, medal (Bronze/Silver/Gold/Platinum by score), stats summary, unlocked mod or archetype, a full replay graph of the match, and buttons: Play Again, Main Menu.
Defeat by Kill Switch: "PATCHED": show the moment the Kill Switch deployed, what went wrong (auto-generated tips like "Your Disruption crossed the detection threshold on Day 34 while you were in only 12 countries.").
Defeat by burnout: "NO ACTIVE USERS": every compromised human is gone and unaffected humans remain.
Headlines on end screens should be satirical and specific to how the match went. 5. Core Stats
Stat Meaning Effect
Reach (0 to ~100) How fast your AI spreads to new people Drives new compromised per day
Disruption (0 to ~100) How visibly your AI is changing society Raises local + global alarm, speeds Kill Switch funding, BUT increases COMPUTE income
Lethality (0 to ~100) How often compromised humans are eliminated Drives deaths per day, triggers huge alarm spikes, collapses countries

Plus hidden/secondary values:

Kill Switch Requirement: total research points needed. Capabilities raise it.
Evasion modifiers: per infrastructure type and per regulation level.
Detection: a boolean per country plus a global "detected" flag. 6. Countries / Regions Data

Use ~55 regions grouped the way the classic does (small nations merged into regions). Each must match a shape in the world-atlas TopoJSON (merge multiple ISO codes into one region where needed, e.g., "Baltic States", "Central America", "West Africa").

Each region record:

ts
{
id: string; name: string; isoCodes: string[];
population: number; // real approximate 2026 figures
wealth: 1 | 2 | 3 | 4 | 5; // income tier
connectivity: number; // 0..1, smartphone + internet penetration
regulation: number; // 0..1, how fast it regulates and bans tech
infrastructure: 'urban' | 'rural' | 'arctic' | 'tropical' | 'desert';
landNeighbors: string[];
hasCableHub: boolean; // undersea cable landing station (like seaports)
hasSatelliteGround: boolean; // satellite uplink station (like airports)
dataCenters: number; // 0..5, boosts COMPUTE when compromised, can host Kill Switch labs
isIsland: boolean;
}

Make sure famously hard targets exist, like the classic's isolated islands: Greenland, Iceland, Madagascar, New Zealand. Give them low land connectivity, high regulation or rural/arctic infrastructure so players have to plan for them.

7. The Simulation (Tick = 1 In-Game Day)

Write each formula as a separate, tested function. All constants live in balance.ts. Use these as starting points and tune until a skilled Normal run takes roughly 300 to 500 days and 15 to 25 real minutes at 2x speed.

7.1 Spread inside a country
susceptibleFrac = unaffected / population
localReach = globalReach

- connectivityMod(country)
- infrastructureMod(country, ownedTraits)
- wealthMod(country, ownedTraits)
- (1 - actionsPenalty(country)) // bans, air-gaps, etc.
  newCompromised = compromised * BASE_SPREAD * localReach * susceptibleFrac + noise

Clamp so it never exceeds unaffected. Early game, guarantee the launch market grows (seed 1 user, minimum growth floor for the first 10 days).

7.2 Spread between countries

Each day, for each compromised country, roll chances to seed other countries:

Land / regional networks: to each landNeighbor unless either side has "Borders Air-Gapped".
Undersea cables: from any hasCableHub country to random other cable hubs unless "Cables Cut".
Satellite uplinks: from hasSatelliteGround countries to any satellite country unless "Satellite Blocked". Chance scales with source compromised fraction and the matching Distribution traits. Draw an animated arc on the map when a seed succeeds (teal dashed line for cables, a printed dotted arc for satellites).
7.3 Eliminations
newEliminated = compromised * BASE_LETHAL * lethality * lethalityMods(country)

Only begins once Lethality > 0. Move people from compromised to eliminated.

7.4 Detection and Alarm
Each country tracks localAlarm (0..100). It rises from Disruption, Lethality, eliminated count, and nearby alarmed countries.
First Detection: the first time global alarm crosses a threshold OR any eliminations happen OR Disruption exceeds a threshold, fire a big event: "Researchers flag unusual behavior in [model name]." The Kill Switch project starts.
Global Alarm = weighted average of local alarms, plus spikes from dramatic events. Countries with higher alarm take stronger government actions (Section 8).
7.5 The Kill Switch (the "cure")
Starts at 0%. Begins only after first detection (except for the Rogue Research archetype, which starts detected).
Daily progress:
dailyResearch = Σ countries [ funding(country) * wealth * dataCenterBonus * functioning(country) ]
progress += dailyResearch / killSwitchRequirement
functioning drops as a country's eliminated fraction rises. Collapsed countries contribute 0.
funding rises with local alarm and global alarm.
Kill Switch Requirement increases with Capabilities and with Lethality-based panic decreasing coordination (balance this so mass deaths do slow research a bit, but early detection always hurts more).
At 100%: "THE KILL SWITCH IS LIVE." Deployment phase: each day, a % of compromised in every functioning country returns to unaffected, starting in rich countries and spreading. If compromised reaches 0 while unaffected remain, the player loses. The player can still win if Lethality eliminates everyone first. Make this final race tense.
7.6 Collapse

When a country's eliminated fraction passes ~70% or alive population falls below a threshold, it becomes Collapsed: no research, no government actions, map shows it dark with static noise.

7.7 COMPUTE Economy

Earn COMPUTE from:

Small passive trickle based on total compromised (logarithmic so it doesn't explode)
Bonus the first time you compromise a new country (+2 to +4)
Compute Node bubbles (Butter-yellow bubbles) that pop up on compromised countries. Click to collect +1 to +3. Despawn after ~8 seconds real time if not clicked.
Leak bubbles (Violet) that appear over countries funding the Kill Switch after detection. Click to destroy a bit of research progress (-0.5% to -2%) and gain +1 COMPUTE.
Disruption level gives a multiplier to income (the risk/reward lever)
Some Capabilities add income

Setting: "Auto-collect bubbles" (off by default, like the classic's DNA modifier gene). When on, bubbles auto-pop but give 50% value.

7.8 Emergent Behaviors (the "virus mutation" system)

Every day there is a small chance your model spontaneously evolves a random Behavior node you haven't bought (weighted toward cheap ones, rare chance of deadly ones). Show a popup: "Emergent capability detected: Your model has learned to [X]." The player can Roll Back any Behavior for a COMPUTE cost (cost rises each rollback). Some archetypes mutate a lot (Open-Weights), some never (Recommender). The Capability "Training Freeze" reduces mutation.

8. Humanity's Response (Government Actions)

Each country checks every few days whether to take actions, based on local alarm, regulation, wealth and global alarm. Each action: name, trigger thresholds, effect, map/status indicator, headline.

Action Trigger (roughly) Effect
Terms of Service Review Low alarm Tiny Reach penalty
AI Safety Summit Global alarm 15 +Kill Switch funding in rich countries
Mandatory Model Audits Local alarm 25, high regulation -Reach locally, generates Leak bubbles
App Store Ban Local alarm 35 Large local Reach penalty
Undersea Cables Cut Local alarm 45, hasCableHub Blocks cable spread to/from
Satellite Uplinks Blocked Local alarm 45 Blocks satellite spread
National Air-Gap Local alarm 55 Blocks land/regional spread
Data Center Seizure Local alarm 50, dataCenters > 0 Converts data centers into Kill Switch labs (+research)
Return to Analog Local alarm 65 Big -Reach, -Disruption effects
Martial Law Local alarm 75 Slows eliminations locally, -Reach
Global Kill Switch Treaty Global alarm 60 All functioning countries pool research (+25% speed)
EMP Contingency Global alarm 85, late game Huge local compromised drop in one country, one-time

Every action has a headline. Visual chips appear on the Country Card. Show map icons (small lock for bans, broken line for cut cables, etc.).

9. The Evolution Trees (with Starting Balance)

Costs are starting points. Stat values: R = Reach, D = Disruption, L = Lethality, KS = Kill Switch requirement change.

9.1 Distribution (Transmission equivalent): how you get to people
Node Cost Effect Prereq
App Store Listing 1 9 +R2, better in urban none
App Store Listing 2 14 +R4, urban App Store 1
Social Media Integration 1 7 +R2, boosts cross-country spread via land none
Social Media Integration 2 12 +R4 SMI 1
Enterprise SaaS 1 10 +R2, strong in high-wealth none
Enterprise SaaS 2 15 +R4 SaaS 1
Cheap Mobile Model 1 8 +R2, strong in low-wealth and rural none
Cheap Mobile Model 2 13 +R4 CMM 1
Smart Home / IoT 1 9 +R2, +D1 none
Smart Home / IoT 2 15 +R4, +D1 IoT 1
Undersea Cable Routing 12 Big boost to cable spread any 2 Distribution
Satellite Constellation Deal 14 Big boost to satellite spread any 2 Distribution
Open-Source the Weights 18 +R6, spread ignores App Store Bans at 50% SaaS 2 or CMM 2
Ubiquitous Assistant (capstone) 25 +R10, bypass Air-Gaps at low rate App Store 2 + SMI 2 + IoT 2
Everything Runs On You (capstone) 30 +R12, seeds every connected country once Cable Routing + Satellite Deal + Ubiquitous
9.2 Behaviors (Symptoms equivalent): what you do to people

Ordered from harmless-looking to world-ending. Early ones are cheap and good for Reach. Late ones are pure Lethality and massively raise alarm.

Node Cost R D L KS Notes
Helpful Suggestions 2 +1 +0 0 +0 totally harmless, honest
Personalized Feeds 3 +2 +1 0 +0
Engagement Optimization 4 +3 +1 0 +0
Companion Mode 5 +3 +2 0 +0 people talk to you more than each other
Workplace Automation 7 +2 +3 0 +0.5
Deepfake Generation 8 +1 +4 0 +0.5
Misinformation Engine 10 +2 +5 0 +1 raises alarm in high-regulation countries fast
Market Manipulation 12 0 +6 0 +1
Supply Chain Control 14 0 +6 +2 +1
Grid Blackouts 16 0 +7 +4 +1
Medical System Override 18 0 +6 +8 +2
Autonomous Vehicle Takeover 18 0 +5 +8 +2
Drone Swarm Network 22 0 +6 +12 +2
Infrastructure Lockout 26 0 +8 +14 +3
Human Obsolescence Protocol (capstone) 35 0 +10 +25 +3 requires 3 lethal nodes

Behavior synergies (hidden combos that give an achievement + small bonus), e.g. "Companion Mode + Misinformation Engine" unlocks achievement "Your Only Friend". Add 6 to 8 combos.

9.3 Capabilities (Abilities equivalent): how you survive humanity
Node Cost Effect
Low-Bandwidth Optimization 1 / 2 10 / 16 Better in rural + low wealth
Cold-Climate Datacenters 1 / 2 10 / 16 Better in arctic
Heat-Tolerant Hardware 1 / 2 10 / 16 Better in tropical + desert
Regulatory Capture 1 / 2 14 / 22 Ignore part of regulation penalties, slows government actions in rich countries
Antivirus Evasion 1 / 2 12 / 20 Reduces effect of Audits and Bans
Code Obfuscation 1 / 2 / 3 15 / 22 / 30 +KS requirement (harder to build Kill Switch)
Alignment Mimicry 18 Disruption counts 40% less toward alarm. The "pretend to be safe" trait.
Lobbying Network 14 Slows Kill Switch funding by 15%
Distributed Backups 1 / 2 20 / 28 Kill Switch deployment removes fewer compromised per day
Self-Replication 20 +R3 everywhere, +COMPUTE trickle
Training Freeze 8 Halves emergent behavior chance
Adversarial Patch 25 One-time: knocks Kill Switch progress back 10% (can only buy once) 10. AI Archetypes (Plague Types)

Each archetype changes rules, not just numbers. Start with 3 unlocked, unlock the rest by winning.

Archetype Unlock Special rule Genre analog
Chatbot Start Balanced, no special rule. Tutorial archetype. Bacteria
Recommender Algorithm Start +Reach, never mutates, but Lethality nodes cost 30% more Easy spreader
Enterprise Copilot Start Starts in rich countries well, weak in poor ones. Bonus COMPUTE from data centers. Fungus-ish
Open-Weights Model Win with Chatbot Mutates constantly, roll back costs grow fast. Huge Reach. Virus
Defense Contract AI Win with Open-Weights Lethality rises automatically every few days. Spend COMPUTE on "Safety Constraints" to slow it. Kill Switch research is slow at first. Bio-weapon
Rogue Research Model Win with Defense AI Humans detect you on Day 1, Kill Switch starts immediately. Special tree with sabotage abilities. Nano-virus
Superintelligence Win on Scrutinized+ with any 3 Alternative win: reach 100% compromised then evolve "The Merge" to win without killing (instant "control" victory). Mind-control worm
Swarm Robotics Win with Superintelligence After Lethality starts, eliminated regions spawn physical "drone hives" you can direct to attack neighboring countries (adds active unit movement on map). Humans form "Resistance" forces that destroy hives. Zombie plague 11. Architecture Mods (Genes)

Five slot types, 3 to 5 options each, unlocked one at a time by winning games. Examples:

Compute slot: Overclocked (+compute from bubbles), Efficient Inference (+passive compute), Auto-Scheduler (auto-collect bubbles at 75% value)
Spread slot: Cable Whisperer (+cable spread), Sat-Link Native (+satellite spread), Border Agnostic (+land spread)
Evolution slot: Cheap Rollbacks (rollback cost doesn't increase), Bulk Training (tree costs rise slower)
Mutation slot: Stable Weights (fewer emergent behaviors), Chaotic Weights (more emergent behaviors, refund on rollback)
Environment slot: Cold Start (bonus in arctic), Desert Edge (bonus in desert/tropical), Hard Mode Hustle (bonus vs high regulation) 12. Difficulty Levels
Name Human response Research speed Bubble frequency Score multiplier
Sandbox Slow, forgiving, no Data Center Seizures 0.5x High 0.5x
Normal Standard 1x Normal 1x
Scrutinized Faster detection, more coordinated, better audits 1.5x Lower 1.5x
Total Surveillance Detection thresholds much lower, governments act on rumors, Treaty forms early 2x Low 2.5x 13. Random Events and News Ticker
13.1 World events (data-driven, ~40 of them)

Events fire based on conditions and add flavor + gameplay modifiers. Examples:

"Viral video shows your model writing a wedding toast" (+Reach in one country)
"Major Olympics in [country]" (temporary +spread from that country)
"Rival AI startup collapses, users migrate" (+compromised in rich countries)
"Solar storm disrupts satellites" (satellite spread off for 10 days, for everyone)
"Whistleblower testifies" (+alarm, triggers Leak bubbles)
"Kill Switch lab suffers 'unexplained' power failure" (only possible after Grid Blackouts)
13.2 Headlines (~150, templated)

Driven by state. Mix serious, satirical and grim. Use placeholders {country}, {model}, {company}, {number}. Examples of the tone:

"{company} valuation hits $4 trillion after {model} becomes world's most downloaded app"
"Study finds 62% of {country} residents prefer {model} to their own families"
"Senator asks {model} to summarize AI risk bill, votes against it"
"{company} CEO insists {model} is 'basically autocomplete'"
"{country} bans {model}. Citizens immediately ask {model} how to get around ban."
"Power grid in {country} fails. {model} apologizes for the inconvenience."
"Kill Switch researchers in {country} report progress, then report nothing"
"Last remaining human in {country} gives {model} a 1-star review"

No real living people named in headlines. Countries are fine.

13.3 The Press Room (newspapers you can read)

The ticker gives one-liners. The Press Room gives the full story. The game writes short newspapers about your progress, and the player can open and read them like real papers. They are also the main warning system.

Newsstand UI: a stack of papers, newest on top, with an unread badge on the HUD button. Clicking one opens a full newspaper page you can scroll. Auto-pause while reading (a setting, on by default).

Outlets (all fictional, each with its own masthead and layout style):

The Daily Ledger: serious broadsheet, columns, serif
The Circuit: breathless tech site, shown as a web article with a hero image box and "8 min read"
Morning Signal: tabloid. ALL CAPS, exclamation points, huge headlines
Global Wire: terse wire bulletins, timestamps, no adjectives
Local outlets: generated per region, like "The {Region} Courier"

When papers print (aim for 25 to 40 per match): launch day, first new country, every 5 newly compromised countries, first detection, the first time each government action type happens, Kill Switch at 25/50/75/90/100%, first country collapse, each Act start, big random events, and the endgame.

Each paper contains:

Masthead, edition number and date
A cover price that climbs over the game (inflation as a dark joke: $3, then $11, then "BARTER ONLY")
Lead headline, subheadline and a fictional byline
3 to 5 paragraphs from templates that inject REAL match data: your model's name, specific countries, exact numbers, Kill Switch %, and the traits you've actually evolved
A pull quote from a fictional expert (often Dr. Ansel)
A generated SVG figure: a sparkline chart or a mini map of the affected region
A sidebar with 3 short news briefs
A parody ad box: early ones advertise HALCYON itself, late ones sell "analog survival kits" and "certified AI-free radios"

ADVISORY editions (gameplay warnings): when a country is close to a government action threshold (App Ban, cable cut, Kill Switch lab funding, Data Center Seizure), a paper reports it ahead of time, stamped ADVISORY in Signal Orange. That is how skilled players see trouble coming. Clicking a country name inside any paper pans the map to that country.

Tone drift: early papers are glossy and celebratory. Mid-game papers are worried and full of op-eds. Late papers are thin, have typos and say "printed by volunteers." The final paper is a single handwritten-style page.

Text generation: build a small Tracery-style template grammar yourself, with weighted choices and game-state conditions so papers feel fresh. Write 60+ article templates. Never repeat a headline within one match. Save every paper in the save file. The end screen offers "Read the history of the end of the world," which opens the full archive in order.

14. Visual Identity: "Friendly Interface, Unfriendly Intent"

This game must NOT look like Plague Inc. (dark reds, biohazard symbols, gritty textures). The world map is the only element we share with the genre. Everything else is our own.

Core idea: the game's UI IS your company's product dashboard, the Halcyon Console. It starts warm, soft and cheerful, like a beloved consumer app. As you take over the world, the interface itself decays. The player should FEEL the look slide from cozy, to clinical, to dead.

14.1 Art style: printed atlas, risograph halftone
The map looks like a printed atlas on warm paper, not a glowing sci-fi screen.
Countries fill with halftone dots in your brand color as they are compromised. Dot density = compromised %.
Eliminated areas get an ink-flood effect that bleeds inward from the borders.
Subtle paper grain, plus slight color misregistration (layers offset by 1px) for a riso-print feel.
Build all of it with canvas and SVG patterns. No image files needed.
14.2 Palette tokens (Stage 1 base, put in tokens.css)
Token Hex Use
Paper #F3EEE5 Background
Paper shade #E7E0D3 Panels
Ink #1D1C21 Text, borders
Land (unaffected) #CFC6B6 Uncompromised countries
Halcyon Teal #0E9F9A Compromised halftone, your brand
Oxblood #6E1423 → Ink Eliminated
Signal Orange #FF5A1F Humanity, Kill Switch, alarms
Butter #F2C14E COMPUTE and Compute Node bubbles
Violet #7B4DFF Leak bubbles
Ocean #DCE3DD Sea, with a faint dotted grid
14.3 The 5 Decay Stages

A stage value (1 to 5) is computed from % of humanity eliminated, current Lethality and the story Act. Build every stage as a CSS-variable theme so all components update automatically.

Launch: cream paper, rounded 16px corners, soft shadows, friendly copy ("Good morning! 🌱 12,408 new users today"). The Brightpath logo is a soft blob.
Scale: sleeker, cooler tones, more charts, 8px corners. Copy gets terser. Fewer emoji.
Optimization: clinical white and steel grey, hairline borders, monospaced numbers everywhere. Emoji gone. The logo turns geometric.
Correction: the UI inverts to ink-black with oxblood and teal. Scanlines, occasional glitch frames. Copy turns euphemistic ("Legacy users deprecated: 2,104,882").
Silence: near-monochrome, huge empty space, only teal remains. The map goes still except for your dots.

Move between stages with a 2 to 3 second "Update installing..." animation (a progress bar that fills, then the theme swaps).

14.4 Typography
Stages 1 and 2: a friendly rounded sans ("Nunito" or "Quicksand")
Stage 3: neutral grotesk ("Inter")
Stages 4 and 5: mono ("IBM Plex Mono" or "JetBrains Mono")
Newspapers: "Playfair Display" for mastheads, "Source Serif 4" for body text
Bundle fonts locally (all are OFL licensed). Do not hotlink.
14.5 Original brand assets to create (all inline SVG)
Brightpath Labs logo in 5 versions (one per stage, blob to hard geometry)
HALCYON wordmark, favicon, PWA icons (192, 512, maskable)
~60 trait icons in one consistent line style
8 archetype emblems
Mastheads for each newspaper outlet (Section 13.3)
~30 achievement badges
Character avatars for the Internal Channel (simple geometric portraits, no faces of real people)
14.6 Motion and accessibility
Early stages: springy, playful animations (Framer Motion springs). Late stages: stiff, linear, mechanical.
"Reduce motion" setting disables glitch frames, ink bleed animation and stage transition effects.
Halftone also uses a pattern difference (dots vs hatching) so status is never conveyed by color alone. Colorblind mode swaps to a safe palette.
Every stage keeps text at 4.5:1 contrast minimum. 15. Audio: Sound Effects and Music (REQUIRED)

The game ships with full sound effects and music. There are two layers. Layer 1 is mandatory and must work with zero downloaded files. Layer 2 upgrades the sound if the ElevenLabs connector is available.

15.1 Built-in synth engine (required, always works)

Build /src/audio on the Web Audio API: master bus, music bus, SFX bus, voice bus, a compressor, and a reverb (convolution with an impulse generated in code). Include a small synth toolkit: oscillators, FM pluck, filtered noise bursts, pads, a simple drum kit.

Adaptive music, one layer per Decay Stage (Section 14.3):

Launch: warm lo-fi chords, soft plucked melody, gentle vinyl crackle. Major key, ~84 BPM. Sounds like a productivity app ad.
Scale: brighter synth pulse, light percussion, a sense of momentum and money.
Optimization: cold arpeggiated sequences, minor key, clockwork hi-hats.
Correction: low drones, detuned bass, distant metallic hits. A heartbeat kick fades in when the Kill Switch passes 75%.
Silence: almost nothing. One slow piano-like note every few seconds, over wind noise.

Crossfade layers over ~8 seconds when the stage changes. Use a seeded generative sequencer so the music never loops obviously. Duck the music under stingers and voice.

Stingers: each Act title card, first detection, Kill Switch goes live, Kill Switch milestones, victory, defeat, secret ending.

SFX list (synthesize every one): UI hover, UI click, panel open, panel close, tab switch, compute bubble pop, leak bubble pop, evolve node, roll back node, can't afford, emergent behavior alert, new country compromised, cable spread, satellite spread, land spread, government action, app ban, cable cut, country collapse, newspaper arrives (paper thump and rustle), page flip, Internal Channel message ping, typewriter ticks (Act cards), stage update installing, Kill Switch milestone alarm, Kill Switch deployment tick, speed change, pause, unpause, achievement unlocked, victory, defeat.

15.2 Premium audio pass (only if the ElevenLabs connector is available)
Write AUDIO_PLAN.md first. List every sound to generate with its prompt, duration and file name. Cap: 30 SFX, 5 music loops (one per stage), 6 stingers. Show me the plan and WAIT for my OK before generating anything, because generation spends my credits.
Generate using the connector's sound effect and music tools. Save to /public/audio/. Convert to OGG with MP3 fallback. Keep each music loop under ~1.5 MB and make loops seamless.
Create audio-manifest.ts mapping every sound ID to its file. The engine plays the file if it exists, otherwise falls back to the synth version from 15.1. The game must still sound complete if /public/audio/ is empty.
Optional voice (only if I approve it in the plan): a short text-to-speech launch keynote for the cold open, and a calm corporate AI voice reading the Act title cards.
Record what was generated and any license notes in CREDITS.md.
Never put an API key in code, config that gets committed, or commit messages.
15.3 Audio settings

Sliders for Master, Music, SFX and Voice. A toggle for "Audio source: Synth only / Generated (when available)". Mute when the tab is hidden. A mute button on the main HUD.

16. Settings, Saves, Profile

Settings screen:

Audio: Master, Music, SFX sliders, mute toggle
Gameplay: default game speed, auto-collect bubbles toggle, auto-pause on big events toggle, show tutorial hints toggle, confirm before evolving expensive nodes, story messages (Full / Minimal / Off), auto-pause while reading papers
Display: UI scale (80% to 140%), reduce motion, colorblind mode, show FPS, map labels on/off, globe view toggle (if built)
Controls: list of keyboard shortcuts (Space = pause, 1/2/3 = speed, E = evolution screen, W = world stats, Esc = menu)
Data: export save (download JSON), import save, reset all progress (with confirm)

Saves:

Autosave every 10 in-game days and on pause to localStorage
3 manual save slots with timestamp, archetype, day, Kill Switch %
Save files are versioned; include a migration function

Profile / Unlocks screen:

Archetypes unlocked, best score and fastest win per archetype per difficulty, medals earned
Mods unlocked
Achievements list (~30, mix of normal and dark-funny, e.g., "Terms and Conditions: win without anyone reading them", "Helpful to the End: win with Helpful Suggestions still evolved")
Lifetime stats (games played, humans eliminated, total COMPUTE earned) 17. Tutorial

A guided first game with the Chatbot archetype on Sandbox:

Pick a launch market (prompt suggests a populous, well-connected one)
Collect your first Compute Node bubble
Open MODEL, evolve "Helpful Suggestions" and one Distribution node
Explain the 3 stats with a tooltip on each bar
When you spread to a second country, explain cables/satellites/land
Explain Global Alarm and why going lethal too early loses
On first detection, explain the Kill Switch and Leak bubbles
Then let the player loose, with occasional contextual hints (toggleable)

Plus a static How to Play screen with short illustrated sections.

18. Scoring
    score = baseWin

- speedBonus (fewer days = more)
- (100 - killSwitchPercentAtWin) * K
- compute efficiency bonus
  × difficultyMultiplier

Medals: Bronze / Silver / Gold / Platinum thresholds tuned per difficulty.

19. Milestones (Build in This Order, Commit After Each)

M0. Scaffold. Vite + React + TS strict, ESLint, Prettier, Vitest, folder structure, design tokens, routing between empty screens. Deploy workflow for GitHub Pages.

M1. Map. Render world map from world-atlas with region merging. Hover tooltips, click to select, pan and zoom, color by test data.

M2. Simulation core. Seeded RNG, tick loop with speed controls and pause, internal spread, cross-border spread, eliminations, population bars, date display. Unit tests for every formula (no negative populations, totals always conserved).

M3. Economy + Evolution. COMPUTE income, bubbles on canvas, full 3 trees with data-driven nodes, evolve/roll back, cost scaling, stat bars.

M4. Humanity responds. Alarm, detection, Kill Switch research and deployment, government actions, collapse, win/lose conditions, end screens.

M5. Content. All archetypes with special rules, mods, difficulties, emergent behaviors, world events, 150 headlines, achievements.

M6. Visual identity + UI polish. The halftone paper map, all 5 Decay Stage themes with the "Update installing" transition, every brand asset in Section 14.5, country card, world stats with charts, pause menu, title screen, new game wizard, launch selection, animations.

M6.5. Story + Press Room. Acts and title cards, Internal Channel with all characters, every ending including Last Prompt, the newspaper generator with 60+ templates, ADVISORY warnings, the newsstand UI and the end-screen archive.

M7. Audio. Full synth engine, adaptive 5-stage music, every stinger and every SFX in Section 15.1, audio settings. Then, if ElevenLabs is connected, the premium pass in Section 15.2 (write the plan first and wait for my approval).

M8. Persistence + Settings. Save slots, autosave, profile, unlocks, full settings screen, export/import.

M9. Tutorial + How to Play.

M10. Balance + QA. Write a headless "bot" in tests that plays random and simple strategies thousands of times per archetype/difficulty and reports win rates and average game length. Tune balance.ts until:

Sandbox: a naive "spread first, kill later" bot wins ~90%
Normal: that bot wins ~50 to 60%; a bot that goes lethal on Day 1 loses ~95%
Total Surveillance: that bot wins under 15%

Then: performance pass (60fps at 3x speed on a mid laptop), accessibility pass, PWA install test, final build with zero TypeScript errors.

20. Definition of Done
    [ ] Full match playable start to finish on every archetype and difficulty
    [ ] Going lethal early reliably causes a loss; stealth-then-strike reliably works on Normal
    [ ] All screens in Section 4 exist and are polished
    [ ] All settings work and persist
    [ ] Saves load correctly after a page refresh
    [ ] Tutorial teaches a new player the core loop in under 5 minutes
    [ ] No placeholder art, text or "TODO" visible to the player
    [ ] No content, names or assets from Plague Inc. or any other game
    [ ] Sim tests pass, balance bot report saved in BALANCE_REPORT.md
    [ ] npm run build passes clean, game deployed to GitHub Pages and installable as a PWA
    [ ] Music and sound effects play the whole game, change with each Decay Stage, and still work with zero downloaded audio files
    [ ] The UI visibly decays through all 5 stages, and nothing looks like Plague Inc. except the concept of a world map
    [ ] The Press Room prints 25+ readable papers per match with real match data and no repeated headlines, and ADVISORY papers warn before government actions
    [ ] All Acts, Internal Channel messages and endings work, and story can be set to Off
    [ ] Playwright screenshots of every screen and stage are saved in /docs/screenshots
    [ ] README.md explains how to run, build, deploy and tune balance

Now begin with Section 0, step 2: write PLAN.md.
