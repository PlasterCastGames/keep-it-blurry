import { buildPolaroidSummary } from './clarity';
import {
  buildGrid,
  canPlaceCryptid,
  coordsEqual,
  findGridPath,
  getReachableTiles,
  getValidRepositionTiles,
} from './grid';
import type {
  ActiveEnemy,
  CryptidDef,
  EnemyDef,
  GameState,
  GridCoord,
  HeadlinesData,
  MapDef,
  PendingSpawn,
  PlacedCryptid,
} from './types';

const FOG_MAX_COOLDOWN = 16;
const FOG_DURATION = 4.5;
const FOG_CLARITY_REDUCTION = 6;
const FOG_SLOW_FACTOR = 0.65;
const CAVALRY_WAVE_REPOSITION_COOLDOWN = 2.5;

function allocUid(state: GameState, prefix: string): string {
  const id = `${prefix}-${state.nextUid}`;
  state.nextUid += 1;
  return id;
}

export function createGameState(
  map: MapDef,
  cryptidsList: CryptidDef[],
  enemiesList: EnemyDef[],
  headlines: HeadlinesData,
): GameState {
  const cryptidDefs: Record<string, CryptidDef> = {};
  for (const c of cryptidsList) {
    cryptidDefs[c.id] = c;
  }

  const enemyDefs: Record<string, EnemyDef> = {};
  for (const e of enemiesList) {
    enemyDefs[e.id] = e;
  }

  return {
    map,
    grid: buildGrid(map),
    cryptidDefs,
    enemyDefs,
    headlines,
    phase: 'prep',
    waveIndex: 0,
    waveElapsed: 0,
    pinecones: map.startingPinecones,
    clarity: 0,
    waveClarityGained: 0,
    fogCooldown: 0,
    fogMaxCooldown: FOG_MAX_COOLDOWN,
    fogActiveTimer: 0,
    fogDuration: FOG_DURATION,
    cryptids: [],
    enemies: [],
    pendingSpawns: [],
    projectiles: [],
    effects: [],
    lastPolaroid: null,
    polaroidHistory: [],
    nextUid: 1,
    totalDefeated: 0,
    soundEvents: [],
  };
}

export function getSellRefund(state: GameState, unit: PlacedCryptid): number {
  const def = state.cryptidDefs[unit.defId];
  if (!def) return 0;
  // Zero-punishment 100% refund between waves; 75% mid-wave
  return state.phase === 'prep' ? def.cost : Math.round(def.cost * 0.75);
}

export function placeCryptid(
  state: GameState,
  defId: string,
  col: number,
  row: number,
): PlacedCryptid | null {
  if (state.phase === 'game_over' || state.phase === 'victory') return null;

  const def = state.cryptidDefs[defId];
  if (!def) return null;
  if (state.pinecones < def.cost) return null;
  if (!canPlaceCryptid(state.grid, state.cryptids, def, col, row)) return null;

  state.pinecones -= def.cost;
  const unit: PlacedCryptid = {
    uid: allocUid(state, def.id),
    defId: def.id,
    archetype: def.archetype,
    anchor: { col, row },
    x: col + 0.5,
    y: row + 0.5,
    attackTimer: 0,
    repositionTimer: 0,
    movePath: [],
    facing: 1,
    attackAnimTimer: 0,
  };
  state.cryptids.push(unit);
  return unit;
}

export function sellCryptid(state: GameState, uid: string): number {
  const idx = state.cryptids.findIndex((u) => u.uid === uid);
  if (idx === -1) return 0;
  const unit = state.cryptids[idx];
  const refund = getSellRefund(state, unit);
  state.pinecones += refund;
  state.cryptids.splice(idx, 1);
  return refund;
}

export function repositionCavalry(
  state: GameState,
  uid: string,
  targetCol: number,
  targetRow: number,
): boolean {
  const unit = state.cryptids.find((u) => u.uid === uid);
  if (!unit) return false;
  const def = state.cryptidDefs[unit.defId];
  if (!def || def.archetype !== 'cavalry') return false;
  if (state.phase === 'wave' && unit.repositionTimer > 0) return false;

  const validTiles = getValidRepositionTiles(state.grid, state.cryptids, unit, def);
  const destination: GridCoord = { col: targetCol, row: targetRow };
  if (!validTiles.some((t) => coordsEqual(t, destination))) return false;

  unit.anchor = destination;
  if (state.phase === 'prep') {
    // Instant move between waves for smooth setup
    unit.x = destination.col + 0.5;
    unit.y = destination.row + 0.5;
    unit.movePath = [];
  } else {
    const currentCell: GridCoord = {
      col: Math.floor(unit.x),
      row: Math.floor(unit.y),
    };
    unit.movePath = findGridPath(state.grid, currentCell, destination);
    unit.repositionTimer = CAVALRY_WAVE_REPOSITION_COOLDOWN;
  }

  return true;
}

export function startNextWave(state: GameState): boolean {
  if (state.phase !== 'prep') return false;
  const waveDef = state.map.waves[state.waveIndex];
  if (!waveDef) return false;

  const pending: PendingSpawn[] = [];
  for (const group of waveDef.spawns) {
    for (let i = 0; i < group.count; i++) {
      pending.push({
        enemyId: group.enemyId,
        spawnAt: group.delay + i * group.interval,
      });
    }
  }
  pending.sort((a, b) => a.spawnAt - b.spawnAt);

  state.pendingSpawns = pending;
  state.waveElapsed = 0;
  state.waveClarityGained = 0;
  state.phase = 'wave';
  state.lastPolaroid = null;

  return true;
}

export function acknowledgePolaroid(state: GameState): void {
  if (state.phase !== 'wave_summary') return;
  state.waveIndex += 1;
  if (state.waveIndex >= state.map.waves.length) {
    state.phase = 'victory';
  } else {
    state.phase = 'prep';
    // Snap Cavalry cleanly back to anchor between waves
    for (const unit of state.cryptids) {
      unit.x = unit.anchor.col + 0.5;
      unit.y = unit.anchor.row + 0.5;
      unit.movePath = [];
      unit.repositionTimer = 0;
    }
  }
}

export function triggerFogCloud(state: GameState): boolean {
  if (state.phase !== 'wave') return false;
  if (state.fogCooldown > 0) return false;

  state.fogCooldown = state.fogMaxCooldown;
  state.fogActiveTimer = state.fogDuration;
  state.soundEvents.push('fog_cloud');

  // Shave a bit of Clarity off!
  state.clarity = Math.max(0, state.clarity - FOG_CLARITY_REDUCTION);
  state.waveClarityGained = Math.max(0, state.waveClarityGained - FOG_CLARITY_REDUCTION);

  // Immediately blind any focusing enemies
  for (const enemy of state.enemies) {
    if (enemy.focusing) {
      enemy.focusing = false;
      enemy.focusProgress = 0;
      enemy.focusTargetUid = null;
      enemy.focusCooldown = 0;
      state.effects.push({
        uid: allocUid(state, 'fx'),
        kind: 'blinded',
        x: enemy.x,
        y: enemy.y - 0.35,
        text: 'FOGGED!',
        color: '#a8f0c6',
        timer: 0,
        duration: 1.0,
      });
    }
  }

  state.effects.push({
    uid: allocUid(state, 'fx'),
    kind: 'floating_text',
    x: state.grid.cols / 2,
    y: state.grid.rows / 2,
    text: `FOG CLOUD! -${FOG_CLARITY_REDUCTION}% Clarity`,
    color: '#d8f3dc',
    timer: 0,
    duration: 1.4,
  });

  return true;
}

function addClarity(state: GameState, amount: number, x: number, y: number, label: string): void {
  state.clarity = Math.min(100, state.clarity + amount);
  state.waveClarityGained = Math.min(100, state.waveClarityGained + amount);
  state.soundEvents.push('camera_snap');

  state.effects.push({
    uid: allocUid(state, 'fx'),
    kind: 'camera_snap',
    x,
    y,
    text: `${label} +${amount}%`,
    color: '#ff6b6b',
    timer: 0,
    duration: 1.15,
    radius: 0.9,
  });

  if (state.clarity >= 100 && state.phase === 'wave') {
    const waveDef = state.map.waves[state.waveIndex];
    const featured = state.cryptids[0]?.defId ?? 'bigfoot';
    const summary = buildPolaroidSummary({
      waveNumber: waveDef?.waveNumber ?? state.waveIndex + 1,
      waveTitle: waveDef?.title ?? 'Exposed!',
      waveClarity: 100,
      totalClarity: 100,
      headlines: state.headlines,
      featuredCryptidId: featured,
    });
    state.lastPolaroid = summary;
    state.phase = 'game_over';
  }
}

function spawnEnemy(state: GameState, defId: string): void {
  const def = state.enemyDefs[defId];
  if (!def || state.grid.path.length === 0) return;

  const start = state.grid.path[0];
  const enemy: ActiveEnemy = {
    uid: allocUid(state, def.id),
    defId: def.id,
    hp: def.maxHp,
    maxHp: def.maxHp,
    pathIndex: 0,
    pathProgress: 0,
    x: start.col + 0.5,
    y: start.row + 0.5,
    slowTimer: 0,
    slowFactor: 1,
    focusCooldown: def.canFocus ? def.focusInterval * 0.45 : 0,
    focusing: false,
    focusProgress: 0,
    focusTargetUid: null,
    hitFlashTimer: 0,
  };
  state.enemies.push(enemy);
}

function distance(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}

function updateCavalryMovement(state: GameState, unit: PlacedCryptid, def: CryptidDef, dt: number): void {
  if (def.archetype !== 'cavalry' || def.moveSpeed <= 0) return;

  const currentCell: GridCoord = {
    col: Math.max(0, Math.min(state.grid.cols - 1, Math.floor(unit.x))),
    row: Math.max(0, Math.min(state.grid.rows - 1, Math.floor(unit.y))),
  };

  // Auto-roam target selection when idle or periodically retargeting
  const reachableZone = getReachableTiles(state.grid, unit.anchor, def.roamRadius);

  // Find best enemy near our roam zone (prioritize focusing enemies, then furthest along trail)
  let bestTile: GridCoord = unit.anchor;
  let bestScore = Number.NEGATIVE_INFINITY;

  for (const enemy of state.enemies) {
    // Find closest tile inside the Cavalry's reachable roam zone to this enemy
    let nearestTile: GridCoord | null = null;
    let nearestDist = Number.POSITIVE_INFINITY;
    for (const tile of reachableZone) {
      const d = distance(tile.col + 0.5, tile.row + 0.5, enemy.x, enemy.y);
      if (d < nearestDist) {
        nearestDist = d;
        nearestTile = tile;
      }
    }

    if (nearestTile && nearestDist <= def.range + 1.25) {
      const progressScore = enemy.pathIndex + enemy.pathProgress;
      const focusBonus = enemy.focusing ? 20 : 0;
      const score = focusBonus + progressScore - nearestDist * 1.5;
      if (score > bestScore) {
        bestScore = score;
        bestTile = nearestTile;
      }
    }
  }

  const finalGoal =
    unit.movePath.length > 0 ? unit.movePath[unit.movePath.length - 1] : currentCell;
  if (!coordsEqual(finalGoal, bestTile)) {
    unit.movePath = findGridPath(state.grid, currentCell, bestTile);
  }

  // Follow grid path step-by-step (guarantees Cavalry walks around obstacles!)
  let remainingMove = def.moveSpeed * dt;
  while (remainingMove > 0 && unit.movePath.length > 0) {
    const nextStep = unit.movePath[0];
    const targetX = nextStep.col + 0.5;
    const targetY = nextStep.row + 0.5;
    const dx = targetX - unit.x;
    const dy = targetY - unit.y;
    const dist = Math.hypot(dx, dy);

    if (Math.abs(dx) > 0.01) {
      unit.facing = dx >= 0 ? 1 : -1;
    }

    if (dist <= remainingMove) {
      unit.x = targetX;
      unit.y = targetY;
      remainingMove -= dist;
      unit.movePath.shift();
    } else {
      unit.x += (dx / dist) * remainingMove;
      unit.y += (dy / dist) * remainingMove;
      remainingMove = 0;
    }
  }
}

function applyDamageToEnemy(
  state: GameState,
  enemy: ActiveEnemy,
  damage: number,
  def: CryptidDef,
): void {
  enemy.hp -= damage;
  enemy.hitFlashTimer = 0.14;

  if (def.slowDuration > 0 && def.slowFactor < 1) {
    enemy.slowFactor = Math.min(enemy.slowFactor, def.slowFactor);
    enemy.slowTimer = Math.max(enemy.slowTimer, def.slowDuration);
  }

  if (def.resetsFocus && enemy.focusing) {
    enemy.focusing = false;
    enemy.focusProgress = 0;
    enemy.focusTargetUid = null;
    enemy.focusCooldown = 0;
    state.soundEvents.push('blinded');
    state.effects.push({
      uid: allocUid(state, 'fx'),
      kind: 'blinded',
      x: enemy.x,
      y: enemy.y - 0.35,
      text: 'BLINDED!',
      color: '#ffd166',
      timer: 0,
      duration: 0.9,
    });
  }
}

export function stepSimulation(state: GameState, dt: number): void {
  // Always tick visual effects and projectiles smoothly
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const p = state.projectiles[i];
    p.progress += dt / p.duration;
    if (p.progress >= 1) {
      if (p.splashRadius > 0) {
        state.effects.push({
          uid: allocUid(state, 'fx'),
          kind: 'splash',
          x: p.toX,
          y: p.toY,
          color: '#b8d8a0',
          timer: 0,
          duration: 0.32,
          radius: p.splashRadius,
        });
      }
      state.projectiles.splice(i, 1);
    } else {
      p.x = p.fromX + (p.toX - p.fromX) * p.progress;
      p.y = p.fromY + (p.toY - p.fromY) * p.progress;
    }
  }

  for (let i = state.effects.length - 1; i >= 0; i--) {
    const fx = state.effects[i];
    fx.timer += dt;
    if (fx.timer >= fx.duration) {
      state.effects.splice(i, 1);
    }
  }

  if (state.phase !== 'wave') return;

  state.waveElapsed += dt;
  if (state.fogCooldown > 0) {
    state.fogCooldown = Math.max(0, state.fogCooldown - dt);
  }
  if (state.fogActiveTimer > 0) {
    state.fogActiveTimer = Math.max(0, state.fogActiveTimer - dt);
  }

  // 1. Process scheduled enemy spawns
  while (state.pendingSpawns.length > 0 && state.pendingSpawns[0].spawnAt <= state.waveElapsed) {
    const next = state.pendingSpawns.shift()!;
    spawnEnemy(state, next.enemyId);
  }

  // 2. Move enemies & tick camera-focusing enemies
  const path = state.grid.path;
  for (let i = state.enemies.length - 1; i >= 0; i--) {
    const enemy = state.enemies[i];
    const def = state.enemyDefs[enemy.defId];
    if (!def) continue;

    if (enemy.hitFlashTimer > 0) {
      enemy.hitFlashTimer = Math.max(0, enemy.hitFlashTimer - dt);
    }
    if (enemy.slowTimer > 0) {
      enemy.slowTimer = Math.max(0, enemy.slowTimer - dt);
      if (enemy.slowTimer === 0) enemy.slowFactor = 1;
    }

    // Focusing behavior (e.g., Telephoto Birdwatcher)
    if (def.canFocus && state.fogActiveTimer <= 0 && state.cryptids.length > 0) {
      if (enemy.focusing) {
        enemy.focusProgress += dt;
        if (enemy.focusProgress >= def.focusDuration) {
          enemy.focusing = false;
          enemy.focusProgress = 0;
          enemy.focusCooldown = 0;
          enemy.focusTargetUid = null;
          addClarity(state, def.focusClarity, enemy.x, enemy.y, 'SNAP!');
          if (state.phase !== 'wave') return;
        }
        // Focusing enemies pause while lining up the shot
        continue;
      } else {
        enemy.focusCooldown += dt;
        if (enemy.focusCooldown >= def.focusInterval && enemy.pathIndex >= 2) {
          // Lock onto nearest cryptid
          let nearest: PlacedCryptid | null = null;
          let nearestDist = Number.POSITIVE_INFINITY;
          for (const unit of state.cryptids) {
            const d = distance(enemy.x, enemy.y, unit.x, unit.y);
            if (d < nearestDist) {
              nearestDist = d;
              nearest = unit;
            }
          }
          if (nearest) {
            enemy.focusing = true;
            enemy.focusProgress = 0;
            enemy.focusTargetUid = nearest.uid;
            continue;
          }
        }
      }
    }

    const fogSlow = state.fogActiveTimer > 0 ? FOG_SLOW_FACTOR : 1;
    const effectiveSpeed = def.speed * enemy.slowFactor * fogSlow;
    enemy.pathProgress += effectiveSpeed * dt;

    while (enemy.pathProgress >= 1 && enemy.pathIndex < path.length - 1) {
      enemy.pathProgress -= 1;
      enemy.pathIndex += 1;
    }

    if (enemy.pathIndex >= path.length - 1) {
      // Leaked into the Sanctuary Den!
      const exitTile = path[path.length - 1];
      state.enemies.splice(i, 1);
      addClarity(state, def.leakClarity, exitTile.col + 0.5, exitTile.row + 0.5, 'EXPOSED!');
      if (state.phase !== 'wave') return;
      continue;
    }

    const from = path[enemy.pathIndex];
    const to = path[enemy.pathIndex + 1];
    enemy.x = from.col + 0.5 + (to.col - from.col) * enemy.pathProgress;
    enemy.y = from.row + 0.5 + (to.row - from.row) * enemy.pathProgress;
  }

  // 3. Move Cavalry & process Cryptid attacks
  for (const unit of state.cryptids) {
    const def = state.cryptidDefs[unit.defId];
    if (!def) continue;

    if (unit.repositionTimer > 0) {
      unit.repositionTimer = Math.max(0, unit.repositionTimer - dt);
    }
    if (unit.attackAnimTimer > 0) {
      unit.attackAnimTimer = Math.max(0, unit.attackAnimTimer - dt);
    }

    updateCavalryMovement(state, unit, def, dt);

    unit.attackTimer = Math.max(0, unit.attackTimer - dt);
    if (unit.attackTimer > 0) continue;

    // Pick best target in range: prioritize focusing enemies (especially for Mothman!), then furthest along path
    let target: ActiveEnemy | null = null;
    let bestPriority = Number.NEGATIVE_INFINITY;
    for (const enemy of state.enemies) {
      if (enemy.hp <= 0) continue;
      const d = distance(unit.x, unit.y, enemy.x, enemy.y);
      if (d <= def.range) {
        const focusPriority = enemy.focusing ? (def.resetsFocus ? 500 : 80) : 0;
        const progress = enemy.pathIndex + enemy.pathProgress;
        const score = focusPriority + progress;
        if (score > bestPriority) {
          bestPriority = score;
          target = enemy;
        }
      }
    }

    if (!target) continue;

    unit.attackTimer = def.attackCooldown;
    unit.attackAnimTimer = 0.22;
    unit.facing = target.x >= unit.x ? 1 : -1;

    const projKind =
      def.id === 'bigfoot' ? 'boulder' : def.id === 'mothman' ? 'beam' : 'claw';
    state.soundEvents.push(projKind);
    state.projectiles.push({
      uid: allocUid(state, 'proj'),
      kind: projKind,
      fromX: unit.x,
      fromY: unit.y,
      toX: target.x,
      toY: target.y,
      x: unit.x,
      y: unit.y,
      progress: 0,
      duration: projKind === 'beam' ? 0.14 : projKind === 'claw' ? 0.12 : 0.24,
      color: def.accent,
      splashRadius: def.splashRadius,
    });

    if (def.splashRadius > 0) {
      for (const enemy of state.enemies) {
        if (enemy.hp <= 0) continue;
        if (distance(target.x, target.y, enemy.x, enemy.y) <= def.splashRadius) {
          applyDamageToEnemy(state, enemy, def.damage, def);
        }
      }
    } else {
      applyDamageToEnemy(state, target, def.damage, def);
    }
  }

  // 4. Clean up defeated enemies & award Pinecones
  for (let i = state.enemies.length - 1; i >= 0; i--) {
    const enemy = state.enemies[i];
    if (enemy.hp <= 0) {
      const def = state.enemyDefs[enemy.defId];
      if (def) {
        state.pinecones += def.reward;
        state.totalDefeated += 1;
        state.soundEvents.push('enemy_defeated');
        state.effects.push({
          uid: allocUid(state, 'fx'),
          kind: 'floating_text',
          x: enemy.x,
          y: enemy.y - 0.2,
          text: `+${def.reward}`,
          color: '#ffe66d',
          timer: 0,
          duration: 0.75,
        });
      }
      state.enemies.splice(i, 1);
    }
  }

  // 5. Check wave completion -> Polaroid Summary!
  if (state.pendingSpawns.length === 0 && state.enemies.length === 0 && state.phase === 'wave') {
    const waveDef = state.map.waves[state.waveIndex];
    const featured =
      state.cryptids.length > 0
        ? state.cryptids[state.waveIndex % state.cryptids.length].defId
        : 'bigfoot';

    const summary = buildPolaroidSummary({
      waveNumber: waveDef.waveNumber,
      waveTitle: waveDef.title,
      waveClarity: state.waveClarityGained,
      totalClarity: state.clarity,
      headlines: state.headlines,
      featuredCryptidId: featured,
    });

    state.pinecones += summary.bonusPinecones;
    state.lastPolaroid = summary;
    state.polaroidHistory.push(summary);
    state.phase = 'wave_summary';
  }
}
