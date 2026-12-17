import { describe, expect, it } from 'vitest';
import cryptidsJson from '../../../assets/data/cryptids.json';
import enemiesJson from '../../../assets/data/enemies.json';
import headlinesJson from '../../../assets/data/headlines.json';
import mapJson from '../../../assets/data/map-whispering-pines.json';
import { buildPolaroidSummary, getClarityTier } from '../clarity';
import {
  buildGrid,
  canPlaceCryptid,
  findGridPath,
  getReachableTiles,
} from '../grid';
import {
  acknowledgePolaroid,
  createGameState,
  placeCryptid,
  repositionCavalry,
  sellCryptid,
  startNextWave,
  stepSimulation,
  triggerFogCloud,
} from '../simulation';
import type { CryptidDef, EnemyDef, HeadlinesData, MapDef } from '../types';

const map = mapJson as MapDef;
const cryptids = cryptidsJson as CryptidDef[];
const enemies = enemiesJson as EnemyDef[];
const headlines = headlinesJson as HeadlinesData;

describe('Grid & Role-Based Placement Rules', () => {
  it('enforces Infantry on path, Ranged/Cavalry off path, and blocks obstacles/entrance/exit', () => {
    const grid = buildGrid(map);
    const bigfoot = cryptids.find((c) => c.id === 'bigfoot')!;
    const mothman = cryptids.find((c) => c.id === 'mothman')!;
    const chupacabra = cryptids.find((c) => c.id === 'chupacabra')!;

    // Infantry (Bigfoot) can be placed on a middle path tile, NOT entrance/exit/grass/obstacle
    expect(canPlaceCryptid(grid, [], bigfoot, 2, 1)).toBe(true);
    expect(canPlaceCryptid(grid, [], bigfoot, 1, 0)).toBe(false); // entrance
    expect(canPlaceCryptid(grid, [], bigfoot, 5, 9)).toBe(false); // exit
    expect(canPlaceCryptid(grid, [], bigfoot, 3, 2)).toBe(false); // grass
    expect(canPlaceCryptid(grid, [], bigfoot, 2, 2)).toBe(false); // boulder obstacle

    // Ranged (Mothman) can be placed set back on grass (1-2 tiles from path), NOT on path or obstacle
    expect(canPlaceCryptid(grid, [], mothman, 3, 2)).toBe(true);
    expect(canPlaceCryptid(grid, [], mothman, 2, 1)).toBe(false); // path
    expect(canPlaceCryptid(grid, [], mothman, 2, 2)).toBe(false); // boulder obstacle
    expect(canPlaceCryptid(grid, [], mothman, 3, 3)).toBe(false); // pine obstacle

    // Cavalry (Chupacabra) can be placed on grass off-path, NOT on obstacle
    expect(canPlaceCryptid(grid, [], chupacabra, 4, 2)).toBe(true);
    expect(canPlaceCryptid(grid, [], chupacabra, 2, 2)).toBe(false); // boulder obstacle
  });

  it('prevents Cavalry pathfinding from passing through obstacles', () => {
    const grid = buildGrid(map);
    // Boulder at (2,2) sits directly between (1,2) and (3,2)
    const path = findGridPath(grid, { col: 1, row: 2 }, { col: 3, row: 2 });
    expect(path.length).toBeGreaterThan(2); // Must detour around (2,2)
    expect(path.some((c) => c.col === 2 && c.row === 2)).toBe(false);

    const reachable = getReachableTiles(grid, { col: 1, row: 2 }, 2);
    expect(reachable.some((c) => c.col === 2 && c.row === 2)).toBe(false);
  });
});

describe('Simulation: Clarity, Cavalry, Fog Cloud & Zero-Punishment Selling', () => {
  it('refunds 100% of cost between waves and 75% mid-wave', () => {
    const state = createGameState(map, cryptids, enemies, headlines);
    const startPinecones = state.pinecones;

    const bf = placeCryptid(state, 'bigfoot', 2, 1);
    expect(bf).not.toBeNull();
    expect(state.pinecones).toBe(startPinecones - 50);

    const prepRefund = sellCryptid(state, bf!.uid);
    expect(prepRefund).toBe(50);
    expect(state.pinecones).toBe(startPinecones);

    // Re-place and start wave -> mid-wave refund is 75%
    const bf2 = placeCryptid(state, 'bigfoot', 2, 1)!;
    startNextWave(state);
    const waveRefund = sellCryptid(state, bf2.uid);
    expect(waveRefund).toBe(38);
  });

  it('allows Cavalry manual reposition to reachable non-obstacle tiles and blocks obstacles', () => {
    const state = createGameState(map, cryptids, enemies, headlines);
    const chupa = placeCryptid(state, 'chupacabra', 4, 2)!;
    expect(chupa).not.toBeNull();

    // Cannot reposition onto boulder obstacle at (2,2) or pine at (3,3)
    expect(repositionCavalry(state, chupa.uid, 2, 2)).toBe(false);
    expect(repositionCavalry(state, chupa.uid, 3, 3)).toBe(false);

    // Can reposition to open grass tile (3,2)
    expect(repositionCavalry(state, chupa.uid, 3, 2)).toBe(true);
    expect(chupa.anchor).toEqual({ col: 3, row: 2 });
  });

  it('grades Polaroid Clarity accurately from Potato Quality to 4K Exposed', () => {
    expect(getClarityTier(0, 0)).toBe('potato');
    expect(getClarityTier(10, 10)).toBe('potato');
    expect(getClarityTier(25, 25)).toBe('blurry');
    expect(getClarityTier(55, 55)).toBe('tooClose');
    expect(getClarityTier(20, 100)).toBe('exposed');

    const summary = buildPolaroidSummary({
      waveNumber: 1,
      waveTitle: 'Sunday Strollers',
      waveClarity: 5,
      totalClarity: 5,
      headlines,
      featuredCryptidId: 'bigfoot',
    });
    expect(summary.stars).toBe(3);
    expect(summary.bonusPinecones).toBe(30);
  });

  it('Fog Cloud reduces Clarity and interrupts focusing enemies', () => {
    const state = createGameState(map, cryptids, enemies, headlines);
    placeCryptid(state, 'bigfoot', 2, 1);
    startNextWave(state);
    state.clarity = 20;
    state.waveClarityGained = 20;

    // Inject a focusing Birdwatcher mid-wave
    state.enemies.push({
      uid: 'bw-test',
      defId: 'birdwatcher',
      hp: 60,
      maxHp: 60,
      pathIndex: 4,
      pathProgress: 0.5,
      x: 4.5,
      y: 1.5,
      slowTimer: 0,
      slowFactor: 1,
      focusCooldown: 0,
      focusing: true,
      focusProgress: 2.0,
      focusTargetUid: state.cryptids[0].uid,
      hitFlashTimer: 0,
    });

    const activated = triggerFogCloud(state);
    expect(activated).toBe(true);
    expect(state.clarity).toBe(14);
    expect(state.enemies[0].focusing).toBe(false);
    expect(state.enemies[0].focusProgress).toBe(0);
  });

  it('completes a wave and produces a Polaroid summary with bonus Pinecones', () => {
    const state = createGameState(map, cryptids, enemies, headlines);
    // Place strong defense on wave 1
    placeCryptid(state, 'bigfoot', 3, 1);
    placeCryptid(state, 'mothman', 3, 2);
    startNextWave(state);

    for (let i = 0; i < 600 && state.phase === 'wave'; i++) {
      stepSimulation(state, 0.1);
    }

    expect(state.phase).toBe('wave_summary');
    expect(state.lastPolaroid).not.toBeNull();
    expect(state.lastPolaroid!.stars).toBe(3);

    acknowledgePolaroid(state);
    expect(state.phase).toBe('prep');
    expect(state.waveIndex).toBe(1);
  });
});
