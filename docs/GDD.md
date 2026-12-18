# Keep It Blurry — Game Design Document (Working Draft)

> **Status:** Vertical Slice — moving to Godot 4.8 (GDScript, portrait, Android first)

## 1. High Concept

**Keep It Blurry** is a casual, lighthearted mobile Tower Defense game where you play as **cryptids** defending your hidden forest sanctuary from waves of nosy tourists, over-caffeinated cryptid hunters, and livestreamers trying to get a clear photo of you.

- **Audience:** Accessible enough for a 9-year-old to pick up and enjoy without spreadsheets, with enough tactical depth and collection loops to keep adults hooked.
- **Tone & Visual Vibe:** Vibrant, slightly goofy Saturday-morning cartoon energy (*Bloons TD* meets *Gravity Falls*) — lighthearted comedy, not horror.
- **Session Length:** Bite-sized 3–5 minute runs (10–15 waves per map) designed as a casual time-waster.
- **Design Principle — Layered Complexity:** Kids can beat Normal/Chill runs by placing cool monsters and tapping fun abilities; adults can chase 0% Clarity ("144p") perfect runs, combo synergies, Hard/No-Sightings modes, and Photo Album completion.

---

## 2. Core Hook: The "Clarity" Meter & Inverted Photo Scoring

Instead of traditional Tower Defense lives/hearts and plain numeric scores, **Clarity (0%–100%)** tracks how clear a photograph the humans have managed to capture. The lower the Clarity at the end of a wave or run, the higher the reward.

### Clarity Grading Scale

| Clarity % | Photo Result | Example Tabloid Headline | Player Reward |
| :--- | :--- | :--- | :--- |
| **0% – 10%** | Smudged brown pixel or a human's thumb over the lens | *"Just a Weird Tree Stump"* | **3 Stars (Potato Quality)** — Max bonus currency & best Film Roll odds |
| **11% – 40%** | Grainy, out-of-focus silhouette hiding behind a bush | *"Bigfoot or Hairy Hiker?"* | **2 Stars (Classic Blur)** — Standard reward |
| **41% – 85%** | Slightly motion-blurred, clearly a monster waving its arms | *"Wait... That's Definitely a Monster!"* | **1 Star (Too Close)** — Survive, minimal bonus |
| **100%** | Crisp, 4K portrait of Bigfoot looking annoyed | *"CRYPTID CONFIRMED! Tour Buses Inbound!"* | **Game Over** — Sanctuary exposed |

### How Clarity Works Mid-Wave

- **Leaks = Major Exposure:** An enemy reaching the end of the trail snaps a clear photo and spikes the Clarity meter (e.g., `+20% Clarity`).
- **Focusing Enemies (Adult Depth):** Certain enemies (like Birdwatchers with telephoto lenses or Camera Drones) pause mid-path to focus. A visible camera focus bracket tightens around a nearby cryptid; if they aren't stunned, knocked back, interrupted, or defeated before the shutter clicks, they add Clarity (e.g., `+5%`) without even reaching the exit.
- **Smudge & Ruin Counterplay:** Support cryptids and abilities directly sabotage camera gear (flashing lenses to reset focus timers, splashing water onto lenses so humans pause to wipe them, shaking/fogging the scene).
- **Between-Wave Snapshots:** Between waves, a quick mini-Polaroid slides in showing how blurry that wave stayed, awarding bonus in-run currency (e.g., *Mystery* / *Pinecones*) for staying under a Clarity threshold (e.g., `< 15%`).

---

### Camera Sight Lines (current rules)

- Every human carries a sweeping view cone. Trees and rocks block it.
- A cryptid in view fills that camera's shutter; a full shutter adds Clarity. Out of view, it drains.
- All cryptids hide off the trail: Bigfoot 1 tile, Mothman 1–2, Chupacabra 1–3. A deeper Chupacabra camp covers less trail.
- Chupacabra roam reach stays short at the start (the playtested size). A later upgrade stat can widen it.
- Balance (2026-12-18): Mothman was too strong, so it now does 9 damage every 1.2 s at range 2.75, and blinding lasts 1.0 s. In a probe, hiding cut average Clarity from about 45 to about 18.
- While placing, tiles are marked Hidden, Risky or Exposed: whether the next wave's cameras would get under half a shutter, at least half, or a photo.
- Exact numbers: `assets/data/` and `docs/superpowers/specs/2026-12-17-godot-port-sight-lines-design.md`. These replace the older focus and on-path rules below.

**Later idea:** day during placement, night during waves, with sight lines as flashlights, lanterns, green night vision and FLIR for the Documentary Crew.

---

## 3. Map Layout & Grid Placement System

Maps use a **tile grid** with winding enemy trails, distinct placement zones based on distance from the path, terrain features, and level obstacles.

### Tile Types & Obstacles

- **Path Tiles:** Routes traversed by incoming humans. Can host front-line melee ("Infantry") cryptids.
- **Off-Path / Backline Tiles:** Positioned at varying distances back from the path for ranged and support cryptids.
- **Water / Pond Tiles:** Specialized terrain required by aquatic cryptids (e.g., Nessie).
- **Obstacles (Rocks, Dense Trees, Cliffs, Props):** Level-specific blockers that occupy grid cells—preventing placement on that tile and blocking movement for ground-roaming units (while flying units or line-of-sight rules may interact differently).

### Unit Placement Archetypes

| Archetype | Placement Rule | Movement | Tactical Role |
| :--- | :--- | :--- | :--- |
| **Infantry (Melee)** | Directly on the path (or immediately adjacent front-line tiles) | Stationary (or short engage radius) | Blocks/slows enemies, brawls at close range |
| **Ranged / Support** | Set back from the path on valid off-path tiles | Stationary | Snipes, debuffs cameras, splashes, buffs allies |
| **Cavalry (Mobile)** | Deployed on valid off-path tiles; auto-roams around obstacles within a zone to chase nearby humans, with optional tap-to-reposition for adult tactics | Mobile around obstacles (grid pathfinding) | Flex defender that intercepts leaks, chases focusing enemies, or repositions to cover split lanes |
| **Aquatic / Terrain** | Placed on matching terrain tiles (e.g., Ponds/Rivers) | Terrain-bound | Controls chokepoints near water, applies Wet/Slow combos |

### Quality-of-Life Rules

- **Zero-Punishment Selling / Repositioning:** Between waves, players can sell or reposition towers for 90%–100% of their cost. This removes frustration for kids who misplace a unit and encourages adults to experiment with mid-run tactical pivots.

---

## 4. The Cryptid Roster (Towers)

Every cryptid has a **one-sentence visual gimmick** for instant kid readability and **two distinct upgrade branches** (Branch A: Raw Power / Branch B: Tactical Utility) for adult depth.

| Cryptid | Archetype | Basic Role (Kid-Friendly) | Upgrade Branch A (Raw Power) | Upgrade Branch B (Tactical / Adult Depth) |
| :--- | :--- | :--- | :--- | :--- |
| **Bigfoot** | Infantry / Heavy Brawler | Placed directly on the path; hurls boulders/logs for splash damage and slows down humans. | **Sasquatch Smash:** Massive AoE stun. | **Blurry Aura:** Lowers focus accuracy/speed of nearby enemies' cameras. |
| **Chupacabra** | Cavalry / Fast Prowler | Agile ground skirmisher that auto-roams its zone around obstacles to ambush humans (or taps to reposition). | **Pack Hunter:** Gains attack speed for every nearby Chupacabra. | **Siphon:** Steals in-run currency (*Pinecones*) from enemies on hit. |
| **Mothman** | Ranged / Sniper & Support | Perched back off the path; shoots glowing eye-beams over obstacles and disrupts camera focus. | **Prophet of Doom:** High single-target boss damage. | **Lamp Lure / Overexposure:** Drops a lantern that pulls enemies backward, or flashes lenses to reset camera focus timers. |
| **Nessie** | Aquatic / Control | Placed in ponds; splashes water to slow enemies and wet lenses. | **Whirlpool:** Pulls enemies together for splash towers. | **Submerge / Lens Splash:** Ambushes fast enemies or forces humans to stop and wipe wet lenses. |
| **Jersey Devil** | Cavalry (Air) / DoT | Swoops across lanes leaving fire/poison trails. | **Inferno:** High damage-over-time across a wide lane. | **Screech:** Strips armor/shields (like night-vision goggles) off tough enemies. |

### Synergy Combos (Hidden Depth)

Adjacent or interacting cryptids trigger readable visual combos (not required on Chill Mode, rewarding on Hard/Endless):
- **Wet + Zap:** Nessie splashes enemies Wet + Mothman eye-beam = bonus shock damage & lens short-circuit.
- **Gather + Smash:** Nessie Whirlpool clumps enemies + Bigfoot boulders = amplified splash stun.
- *(More combos to be designed as roster expands.)*

---

## 5. Active Play & Difficulty Modes

### Active Cooldown Abilities

- **Fog Cloud / Shake the Camera:** A simple tap-to-trigger cooldown ability. Kids tap it whenever things get scary; adults time it to interrupt boss spawns, break camera locks, or shave a few percent off Clarity in a pinch.
- Additional abilities (e.g., *Tripwire Vine*) can be unlocked via Photo Album sets.

### Difficulty Tiers

- **Chill Mode (Kid-Friendly / Casual):** Forgiving Clarity thresholds, slower waves, easy to clear by placing favorite cryptids.
- **No-Sightings Mode (Adult Challenge):** Tighter Clarity/leak rules (e.g., one leak fails or strict low-Clarity cap), faster waves, higher focus pressure.
- **Endless Mode *(Post-MVP)*:** High-score sandbox for synergy min-maxing.

---

## 6. Enemy Roster (Humans)

Lighthearted, instantly readable silhouettes with clear camera-related behaviors:

- **Lost Tourists:** Slow, basic fodder carrying selfie sticks.
- **Conspiracy Bloggers:** Fast, fragile runners who drop extra in-run currency.
- **TV Ghost Hunters:** Armored enemies wearing night-vision goggles (immune to Blurry debuffs until their gear is stripped by armor-breakers like Jersey Devil).
- **Birdwatchers / Camera Drones (Focusing Enemies):** Pause mid-path to lock a camera bracket onto a cryptid, adding Clarity if not interrupted in time.
- **Boss — The Documentary Crew:** Massive news van that periodically deploys smaller interns and requires coordinated stun, armor-strip, and lens disruption.

---

## 7. Meta-Progression: Photo Album & Hybrid Footprint Economy

Instead of generic loot chests, completing runs awards **Film Rolls / Tabloid Packs** (higher-tier rolls for lower Clarity).

### Inverted Photo Rarities

The worse the photography, the rarer the collectible card:

| Rarity | Label | Visual Gag | Duplicate Payout |
| :--- | :--- | :--- | :--- |
| **Common** | Slightly Fuzzy | Out-of-focus monster silhouette in the bushes | +10 Footprints |
| **Rare** | Grainy VHS | Pixelated, static-heavy night-vision shot | +25 Footprints |
| **Epic** | Total Smudge | Giant brown streak rushing past the lens | +60 Footprints |
| **Legendary** | Complete Fail | Thumb over lens, dropped phone pointing at the sky, or black square (*"Forgot Lens Cap"*) | +150 Footprints |

### Themed Album Pages (6–8 Cards per Set)

Bite-sized sets so kids finish pages frequently and feel rewarded:
- **Set 1 — "Is That a Bear?"** *(Classic forest blurs)* → Permanent +5% Bigfoot range buff.
- **Set 2 — "Bad Timing"** *(Tourists sneezing, tripping, blinking)* → Unlocks new active ability (*Tripwire Vine*).
- **Set 3 — "Photobombs"** *(Cryptids ruining selfies)* → Unlocks silly cosmetic pack (tiny sunglasses for Nessie, tinfoil hat for Mothman).
- **Set 4 — "Front Page Flops"** *(Legendary fails)* → Unlocks secret Cryptid tower (e.g., Fresno Nightcrawler or Jackalope).

### Hybrid Footprint Economy

Duplicate cards instantly convert into **Footprints** (with a playful animation, like a cryptid stomping on the extra Polaroid). Footprints serve three balanced roles:
1. **Light Permanent Stat Upgrades (Kid-Friendly):** Modest base stat bumps so a 9-year-old stuck on a map can power up over a few casual runs without breaking adult balance.
2. **Darkroom Shop (Bad-Luck Protection):** Adults and completionists can spend Footprints to directly craft missing Photo Album cards instead of fighting pure RNG.
3. **Unlocks & Cosmetics:** Unlock new cryptids, maps, active abilities, and goofy hats/cosmetics.

---

## 8. Locked Technical Decisions & Next Steps

### Locked Decisions
- **Tech Stack:** Godot 4.8 with GDScript (replacing the TypeScript prototype).
- **Orientation:** Portrait (vertical, one-handed mobile layout; centered cleanly on desktop).
- **Cavalry Controls:** Auto-roam within a bounded home zone (navigating around grid obstacles) + optional tap-to-reposition for manual tactical control.
- **In-Run Currency:** **Pinecones** (earned from stopping enemies & blurry wave bonuses) vs. meta currency **Footprints**.
- **Testing & Data Split:** Pure rules in `game/core/` tested by `game/tests/run.sh`; game data (cryptids, maps, waves, tabloid headlines) stored in `assets/data/` per `LICENSE.md`.

### Upcoming Exploration
1. **Playtest Vertical Slice:** Gather hands-on feedback on tile size, Cavalry movement readability, and Clarity pacing.
2. **Upgrade Branches & Synergy Combos:** Add Branch A / Branch B upgrades and Wet + Zap / Gather + Smash combos.
3. **Photo Album Meta-Game:** Persist unlocked Polaroid cards and Footprints locally (`localStorage` / IndexedDB) with Darkroom crafting.
4. **Custom Art & Audio:** Support dropping hand-drawn sprites/photos into `assets/art/` and playful sound effects into `assets/audio/`.
