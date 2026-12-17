# AGENTS.md — Keep It Blurry

Guidance for AI coding agents working in the **Keep It Blurry** repository.

## Project Overview

**Keep It Blurry** is a casual, lighthearted mobile Tower Defense game where the player controls cryptids defending their forest sanctuary from camera-wielding humans.
- **Source of truth for game design:** [`docs/GDD.md`](docs/GDD.md)
- **Current stage:** Godot 4.8 port of the vertical slice (GDScript, portrait, Android first). The TypeScript prototype stays until the port matches it.
- **Godot layout:** `game/core/` (rules, no nodes or drawing), `game/view/` (scenes, drawing, input), `game/tests/`.
- **Godot commands:** `game/tests/run.sh` (tests), `godot --path .` (play), `godot --headless --path . --export-debug "Android" build/keep-it-blurry.apk` (phone build).

## Core Design Pillars (Keep These Front and Center)

1. **Kid-Accessible, Adult-Deep:** Every cryptid, enemy, and UI indicator should be readable in one glance by a 9-year-old, while preserving tactical positioning, camera-focus interruption, synergy combos, and low-Clarity mastery for adults.
2. **Clarity Is the Core Loop:** Scoring and survival revolve around the **Clarity % meter** (0%–100%) and humorous Polaroid/tabloid photo outcomes—not generic HP hearts alone.
3. **Tactical Grid with Role-Based Placement:** Maps are tile grids with obstacles. Unit archetypes obey spatial placement rules (Infantry on/near path, Ranged set back, Cavalry mobile around obstacles within bounds, Aquatic on water tiles).
4. **Rewarding, Low-Frustration Progression:** Zero-punishment selling/repositioning between waves, and a Hybrid Footprint economy (light stat upgrades + Darkroom card crafting + unlocks/cosmetics).

## Repository Layout & Split Licensing

Respect the split-license boundary defined in [`LICENSE.md`](LICENSE.md):
- `game/` — MIT-licensed Godot source (GDScript).
- `src/` — MIT-licensed TypeScript prototype:
  - `src/core/` — Pure, DOM-free TypeScript game simulation (grid, pathfinding, placement validation, Clarity math, wave loop) + Vitest unit tests.
  - `src/render/` — HTML5 Canvas 2D renderer and Polaroid snapshot generator.
  - `src/main.ts` & `src/style.css` — Mobile-first portrait HUD, touch/mouse input, and wave-end modals.
- `assets/` — All Rights Reserved proprietary creative assets and game data (`assets/art`, `assets/ui`, `assets/audio`, `assets/data`).
- `docs/` — Design docs, architecture decisions, and planning notes.

Keep engine-agnostic game rules and balancing tables cleanly separated and **data-driven** (cryptid stats, maps, waves, and tabloid headlines loaded from `assets/data/` rather than hardcoded across scripts).

## Build, Dev & Verification Commands

- `npm run dev` — Start Vite dev server (use `npm run dev -- --host` to playtest on a phone/tablet on your local network).
- `npm run test` — Run Vitest unit tests for `src/core/`.
- `npm run typecheck` — Run `tsc --noEmit`.
- `npm run build` — Production Vite bundle check.

## Working Agreements for Agents

- **Update docs when decisions solidify:** Whenever a design rule, mechanic, or technical choice is finalized, update `docs/GDD.md` (or add a focused doc under `docs/`) so future sessions stay aligned.
- **Keep `game/core/` pure and testable:** no nodes, scenes, input or drawing; cover rule changes in `game/tests/`.
- **Keep `src/core/` pure and testable:** Never import DOM or Canvas APIs into `src/core/`. All grid placement rules, obstacle pathfinding, and Clarity mechanics should remain deterministic and unit-tested.
- **Optimize for Portrait mobile playtesting:** Keep touch targets thumb-friendly, text crisp and readable for a 9-year-old, and visuals expressive without clutter.
- **Verify changes:** Run `npm run typecheck`, `npm run test`, and `npm run build` whenever source code is added or modified.
