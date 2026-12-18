# Godot Port with Camera Sight Lines Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Godot version of Keep It Blurry, playable on an Android phone, where hiding from camera view cones is the core of placement.

**Architecture:** Rules are plain `RefCounted` GDScript in `game/core/` with no scene or node access, driven by the JSON in `assets/data/`. A thin view layer in `game/view/` draws the state, forwards taps and drains an event list. Positions are in tile units.

**Tech Stack:** Godot 4.8-stable, GDScript, no add-ons or third-party packages.

**Spec:** `docs/superpowers/specs/2026-12-17-godot-port-sight-lines-design.md`

## Global Constraints

- Godot 4.8-stable, GDScript, portrait, Android first; web export only if cheap.
- `project.godot` at the repo root; GDScript in `game/`; data and art stay in `assets/`; `.gdignore` in `node_modules/` and `dist/`.
- `game/core/` never references nodes, scenes, input or drawing.
- Each human type defines its sight shape and look in data.
- The TypeScript prototype is not modified or removed in this plan.
- Static typing on all GDScript signatures.
- Readable at a glance by a 9-year-old; touch targets at least 48 dp.
- Every commit ends with the session's `Co-Authored-By` line.

## Review Focus

- Phone call or app switch mid-wave: on return nothing teleports or snaps instantly (step `dt` capped at 0.05). Task 4.
- A cryptid sold or moved while being photographed: the shutter drains, no error. Task 3.
- Double-tap on Start Wave or Continue: no skipped or doubled wave. Task 4.
- Tap outside the board or in the letterbox margin: ignored. Task 6.
- Tall or short phone screens: whole board and all buttons visible, not under the notch. Task 6.

## File Structure

```text
project.godot
game/core/   game_data.gd grid.gd sight.gd unit.gd human.gd sim.gd clarity.gd exposure.gd
game/view/   main.tscn main.gd board_view.gd hud.gd polaroid_modal.gd sfx.gd
game/tests/  run.gd test_case.gd test_data.gd test_grid.gd test_sight.gd test_sim.gd test_exposure.gd test_view.gd
```

Test command for every task (call it **TEST**):
`godot --headless --path . --import && godot --headless --path . -s res://game/tests/run.gd`
Pass means exit code 0 and a final line `N passed, 0 failed`.

---

### Task 1: Engine, project skeleton, data

**Files:** Create `project.godot`, `game/core/game_data.gd`, `game/tests/{run,test_case,test_data}.gd`, `node_modules/.gdignore`, `dist/.gdignore`; modify `.gitignore` (add `.godot/`, `build/`), `assets/data/*.json`.

**Interfaces — Produces:**
- `GameData.load_all() -> Dictionary` with keys `map`, `cryptids` (by id), `enemies` (by id), `headlines`. JSON keys keep their current camelCase.
- `TestCase` with `check(condition: bool, label: String)` and `check_eq(actual: Variant, expected: Variant, label: String)`; `run.gd` runs every `test_*` method in every `game/tests/test_*.gd` and exits 1 on any failure.

- [ ] **Step 1:** Preserve the prototype work: `git switch spike/sight-cones`, commit everything modified or untracked as "Spike: camera sight cones and off-trail placement", `git switch godot-port`, then `git checkout spike/sight-cones -- assets/data && git commit -m "Carry sight and placement data to Godot port"`.
- [ ] **Step 2:** Install the editor outside the repo: download `Godot_v4.8-stable_linux.x86_64.zip` and `SHA512-SUMS.txt` from `https://github.com/godotengine/godot-builds/releases/download/4.8-stable/`, verify with `sha512sum -c --ignore-missing`, unpack to `~/.local/share/godot-4.8/`, symlink as `~/.local/bin/godot`. `godot --version` starts with `4.8.stable`.
- [ ] **Step 3:** Add to each entry in `enemies.json` `sight.shape: "cone"` and `sight.color` (`#fff4aa` for all three).
- [ ] **Step 4:** Write the failing `test_data.gd`:

```gdscript
func test_values() -> void:
	var d := GameData.load_all()
	check_eq(int(d.cryptids.bigfoot.minPathDist), 1, "bigfoot min")
	check_eq(int(d.cryptids.bigfoot.maxPathDist), 1, "bigfoot max")
	check_eq(int(d.map.obstacles.size()), 11, "obstacles")
	check_eq(float(d.enemies.birdwatcher.sight.range), 3.8, "birdwatcher range")
	check_eq(d.enemies.tourist.sight.shape, "cone", "shape")
```

- [ ] **Step 5:** Write `project.godot` (portrait, base 720x1280, stretch `canvas_items`, aspect `expand`), runner and `GameData`. **TEST** passes.
- [ ] **Step 6:** Commit "Add Godot project skeleton and data loading".

### Task 2: Grid, placement, pathfinding

**Files:** Create `game/core/grid.gd`, `game/tests/test_grid.gd`. Reference: `src/core/grid.ts`.

**Interfaces — Produces** (`class_name Grid`, tiles are `Vector2i(col, row)`):
`static build(map: Dictionary) -> Grid`; `cols`, `rows`, `path: Array[Vector2i]`; `kind(t) -> String` (`grass|path|entrance|exit|obstacle`, `""` off-board); `dist_from_path(t) -> int` (Manhattan to nearest trail tile); `can_place(def: Dictionary, occupied: Array[Vector2i], t) -> bool`; `valid_placements(def, occupied) -> Array[Vector2i]`; `reachable(origin, steps) -> Array[Vector2i]`; `find_path(start, goal) -> Array[Vector2i]` (excludes start); `roam_tiles(anchor) -> Array[Vector2i]`.

- [ ] **Step 1:** Failing tests:
  - `can_place`: bigfoot true at (3,2), false at (2,1), (0,9), (2,2); mothman true at (3,2), false at (2,1), (3,3); chupacabra false on an occupied tile.
  - `find_path((1,2), (3,2))` has size > 2 and excludes (2,2).
  - `roam_tiles`: for every chupacabra placement `t`, no returned tile has `dist_from_path` above that of `t`; the largest count of trail tiles among depth-1 camps exceeds that among depth-3 camps.
- [ ] **Step 2:** **TEST** fails on missing `Grid`.
- [ ] **Step 3:** Implement. Ground walkers cross `grass` and `path` only, 4-directional BFS. `roam_tiles`: with `d = dist_from_path(anchor)`, `stretch = max(1, 4 - d)`, `home` = index of the nearest trail tile (first on ties): tiles from `reachable(anchor, d + stretch - 1)` with `dist_from_path <= d` and `abs(nearest_index(tile) - home) <= stretch`.
- [ ] **Step 4:** **TEST** passes. Commit "Add grid, placement and pathfinding".

### Task 3: Sight and camera behaviour

**Files:** Create `game/core/{sight,human}.gd`, `game/tests/test_sight.gd`.

**Interfaces — Produces:**
- `Sight.ray_length(grid, from: Vector2, angle: float, max_dist: float) -> float` (0.1-tile steps, stops at obstacles)
- `Sight.can_see(grid, from: Vector2, heading: float, sight: Dictionary, target: Vector2) -> bool` (`halfAngle` in degrees; targets within 0.3 ignore the angle)
- `Sight.sweep_heading(travel_angle: float, elapsed: float, seed: int) -> float` = `travel_angle + sin(elapsed * 1.6 + seed) * 0.75`
- `Human` fields: `uid: int`, `type_id: String`, `hp`, `max_hp`, `pos: Vector2`, `path_index: int`, `path_progress: float`, `heading`, `shutter` (seconds filled), `target_uid` (-1 none), `recharge`, `slow_factor`, `slow_timer`
- `Human.watch(dt: float, grid: Grid, sight: Dictionary, targets: Dictionary) -> bool` — `targets` maps cryptid uid to position; true on the step it snaps.

- [ ] **Step 1:** Failing tests on an open 7x10 grid and on one with an obstacle between camera and target:
  - `can_see` true dead ahead in range; false beyond range, outside the half angle, and behind the obstacle.
  - With tourist sight (shutter 2.0): 1.9 s in view returns false; the next 0.1 s returns true, then `recharge == 2.5` and `shutter == 0`.
  - 1 s in view then 0.5 s with an empty `targets` leaves `shutter` at 0.5, no snap, no error.
- [ ] **Step 2:** **TEST** fails. **Step 3:** Implement; keep the current target while still visible, else take any visible one. Dispatch on `sight.shape` with only `cone` implemented.
- [ ] **Step 4:** **TEST** passes. Commit "Add sight lines and camera shutter".

### Task 4: Simulation

**Files:** Create `game/core/{unit,sim,clarity}.gd`, `game/tests/test_sim.gd`. Reference: `src/core/simulation.ts` and `clarity.ts` on `spike/sight-cones`.

**Interfaces — Produces:**
- `Unit` fields: `uid`, `type_id`, `anchor: Vector2i`, `pos: Vector2`, `attack_timer`, `reposition_timer`, `move_path`, `facing`
- `Sim.new(data: Dictionary)`; `phase: String` (`prep|wave|wave_summary|victory|game_over`), `grid`, `units`, `humans`, `pinecones`, `clarity`, `wave_index`, `fog_cooldown`, `fog_timer`, `last_polaroid: Dictionary`, `events: Array[Dictionary]` (`{kind, pos, text}`; kinds `boulder|beam|claw|defeated|snap|blinded|fog`)
- `place(type_id, t) -> Unit` (null if refused), `sell(uid) -> int`, `reposition(uid, t) -> bool`, `start_wave() -> bool`, `step(dt: float) -> void`, `fog() -> bool`, `acknowledge_polaroid() -> void`
- `Clarity.tier(wave: int, total: int) -> String`, `Clarity.summary(wave_number, wave_title, wave_clarity, total_clarity, headlines, featured_id) -> Dictionary` (keys as `PolaroidSummary` in `types.ts`)

- [ ] **Step 1:** Failing tests:
  - Port the six simulation and clarity cases in `core.test.ts` (refund 50 in prep, 38 mid-wave; reposition refuses (2,2) and (3,3), accepts (3,2); tiers 0/0 potato, 25 blurry, 55 tooClose, total 100 exposed; fog takes clarity 20 to 14 and empties shutters; wave 1 ends in `wave_summary`). Place bigfoot at (1,2) or (4,2).
  - `start_wave()` twice returns true then false; `acknowledge_polaroid()` twice advances `wave_index` by 1.
  - `step(30.0)` advances no further than `step(0.05)`.
  - A mothman hit on a filling camera sets `recharge` to 1.5; a bigfoot hit does not.
  - No shutter fills while `fog_timer > 0`.
- [ ] **Step 2:** **TEST** fails. **Step 3:** Port `stepSimulation` and its helpers in the same order, using Task 3 for cameras; a human with `sight.stops` does not move while its shutter fills. Constants: fog cooldown 16, duration 4.5, clarity -6, slow 0.65; reposition cooldown 2.5; blind 1.5; recharge 2.5. Drop `focusInterval`, `focusDuration`, projectiles and visual effects (the view animates from `events`).
- [ ] **Step 4:** **TEST** passes. Commit "Port the simulation".

### Task 5: Exposure preview rules

**Files:** Create `game/core/exposure.gd`, `game/tests/test_exposure.gd`.

**Interfaces — Produces:**
- `Exposure.share(grid, sights: Array[Dictionary], t: Vector2i) -> float`
- `Exposure.level(share: float) -> String`: `< 0.08` `hidden`, `< 0.15` `risky`, else `exposed`
- `Exposure.seen_from(grid, sights, t) -> Array[int]` — trail indices
- `Sim.next_wave_sights() -> Array[Dictionary]`

- [ ] **Step 1:** Failing tests: `level(0.079)`, `level(0.08)`, `level(0.15)` give hidden, risky, exposed; `share` is 0 for empty `sights`; wave 1 yields one sight; with all three sights the bigfoot placements include at least two different levels.
- [ ] **Step 2:** **TEST** fails. **Step 3:** Sample each trail segment at progress 0, .25, .5, .75; a sample sees `t` if `can_see` succeeds for any sight with `halfAngle` widened by `rad_to_deg(0.75)`. Recompute only when the wave changes.
- [ ] **Step 4:** **TEST** passes. Commit "Add hiding-spot exposure levels".

### Task 6: Playable board and HUD

**Files:** Create `game/view/{main.tscn,main.gd,board_view.gd,hud.gd}`, `game/tests/test_view.gd`; set main scene in `project.godot`. Reference: `src/main.ts` for controls and hint text.

**Interfaces — Produces:** `BoardView.tile_at(local: Vector2) -> Vector2i`, `Vector2i(-1, -1)` outside the board.

- [ ] **Step 1:** Failing tests: `tile_at` returns (0,0) just inside the top-left, (6,9) just inside the bottom-right, (-1,-1) one pixel outside each edge.
- [ ] **Step 2:** **TEST** fails. **Step 3:** Draw with `_draw()` placeholder shapes: trail, trees, rocks, labelled cryptids and humans, beams as polygons clipped by `Sight.ray_length` (red while filling), shutter ring over the target. While placing, mark allowed tiles hidden/risky/exposed using colour **and** an icon (leaf, `?`, eye); tapping a tile highlights `seen_from` trail tiles, a second tap places.
- [ ] **Step 4:** HUD: wave, pinecones, Clarity bar, three cryptid cards, Fog, Start Wave (refused with no cryptids), 1x/2x, sell, move. Respect the display safe area.
- [ ] **Step 5:** **TEST** passes. Run `godot --path .`, play wave 1, confirm no errors in the output; repeat at window sizes 360x640 and 360x800.
- [ ] **Step 6:** Commit "Add playable board and HUD".

### Task 7: Polaroid and sound

**Files:** Create `game/view/{polaroid_modal.gd,sfx.gd}`; modify `main.gd`.

- [ ] **Step 1:** Modal on `wave_summary` and `game_over`: `assets/art/polaroid-<featured>.jpg`, headline, stars, rating, bonus, Continue / Try Again.
- [ ] **Step 2:** `Sfx.play(kind: String)` for each event kind, using short tones generated in code (`AudioStreamWAV`), with a mute button.
- [ ] **Step 3:** **TEST** passes. Play all five waves to victory, and lose once; both return to a working state.
- [ ] **Step 4:** Commit "Add Polaroid results and placeholder sounds".

### Task 8: Phone build and docs

**Files:** Create `export_presets.cfg`; modify `AGENTS.md`, `README.md`, `LICENSE.md`, `docs/GDD.md`.

- [ ] **Step 1:** Set up Android export following `https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_android.html` (JDK, Android SDK, 4.8 export templates). Commands needing `sudo` are given to the owner to run. No keystores or passwords in git.
- [ ] **Step 2:** `mkdir -p build && godot --headless --path . --export-debug "Android" build/keep-it-blurry.apk` exits 0 and the APK exists.
- [ ] **Step 3:** Owner installs it on the phone (step-by-step instructions given) and plays a wave.
- [ ] **Step 4:** Add a web preset; keep it only if it exports without extra work.
- [ ] **Step 5:** Update docs: Godot commands and layout; MIT covers `game/`; GDD gets the camera rules, off-trail placement, exposure levels, day/night as later, and Godot as the stack.
- [ ] **Step 6:** **TEST** passes. Commit "Add Android export and update docs".
