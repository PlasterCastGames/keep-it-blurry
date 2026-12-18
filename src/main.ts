import './style.css';
import cryptidsJson from '../assets/data/cryptids.json';
import enemiesJson from '../assets/data/enemies.json';
import headlinesJson from '../assets/data/headlines.json';
import mapJson from '../assets/data/map-whispering-pines.json';
import { sfx } from './audio/sfx';
import { canPlaceCryptid, getCell } from './core/grid';
import {
  acknowledgePolaroid,
  createGameState,
  getSellRefund,
  placeCryptid,
  repositionCavalry,
  sellCryptid,
  startNextWave,
  stepSimulation,
  triggerFogCloud,
} from './core/simulation';
import type {
  CryptidDef,
  EnemyDef,
  GameState,
  HeadlinesData,
  MapDef,
} from './core/types';
import { renderGameCanvas } from './render/canvasRenderer';
import { drawCryptidPortrait } from './render/cryptidArt';
import { preloadPolaroidArt, renderPolaroidSnapshot } from './render/polaroidRenderer';

const mapDef = mapJson as MapDef;
const cryptidDefs = cryptidsJson as CryptidDef[];
const enemyDefs = enemiesJson as EnemyDef[];
const headlinesData = headlinesJson as HeadlinesData;

let state: GameState = createGameState(mapDef, cryptidDefs, enemyDefs, headlinesData);
let placingDefId: string | null = 'bigfoot';
let selectedUnitUid: string | null = null;
let repositioningUnitUid: string | null = null;
let speedMultiplier = 1;
let customHint: string | null = null;
let hintTimer = 0;
let polaroidShownForWave: number | null = null;
let shakeAmount = 0;

// DOM elements
const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const canvasWrap = canvas.parentElement as HTMLElement;
const waveLabelEl = document.getElementById('wave-label') as HTMLElement;
const pineconeCountEl = document.getElementById('pinecone-count') as HTMLElement;
const clarityTextEl = document.getElementById('clarity-text') as HTMLElement;
const clarityFillEl = document.getElementById('clarity-fill') as HTMLElement;
const hintBannerEl = document.getElementById('hint-banner') as HTMLElement;
const cryptidTrayEl = document.getElementById('cryptid-tray') as HTMLElement;
const fogBtn = document.getElementById('fog-btn') as HTMLButtonElement;
const waveBtn = document.getElementById('wave-btn') as HTMLButtonElement;
const speedBtn = document.getElementById('speed-btn') as HTMLButtonElement;
const muteBtn = document.getElementById('mute-btn') as HTMLButtonElement;

const inspectorEl = document.getElementById('unit-inspector') as HTMLElement;
const inspectorNameEl = document.getElementById('inspector-name') as HTMLElement;
const inspectorRoleEl = document.getElementById('inspector-role') as HTMLElement;
const repositionBtn = document.getElementById('reposition-btn') as HTMLButtonElement;
const sellBtn = document.getElementById('sell-btn') as HTMLButtonElement;
const closeInspectorBtn = document.getElementById('close-inspector-btn') as HTMLButtonElement;

const polaroidModal = document.getElementById('polaroid-modal') as HTMLElement;
const polaroidCanvas = document.getElementById('polaroid-canvas') as HTMLCanvasElement;
const polaroidHeadlineEl = document.getElementById('polaroid-headline') as HTMLElement;
const polaroidStarsEl = document.getElementById('polaroid-stars') as HTMLElement;
const polaroidRatingEl = document.getElementById('polaroid-rating') as HTMLElement;
const polaroidSubEl = document.getElementById('polaroid-sub') as HTMLElement;
const polaroidContinueBtn = document.getElementById('polaroid-continue-btn') as HTMLButtonElement;

function flashHint(message: string, duration = 2.6): void {
  customHint = message;
  hintTimer = duration;
}

function resizeCanvas(): void {
  const rect = canvasWrap.getBoundingClientRect();
  const aspect = state.grid.cols / state.grid.rows;
  let drawW = rect.width;
  let drawH = drawW / aspect;
  if (drawH > rect.height) {
    drawH = rect.height;
    drawW = drawH * aspect;
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.style.width = `${Math.floor(drawW)}px`;
  canvas.style.height = `${Math.floor(drawH)}px`;
  canvas.width = Math.max(1, Math.floor(drawW * dpr));
  canvas.height = Math.max(1, Math.floor(drawH * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function buildCryptidTray(): void {
  cryptidTrayEl.innerHTML = '';
  for (const def of cryptidDefs) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cryptid-card';
    btn.dataset.defId = def.id;

    const portrait = document.createElement('canvas');
    portrait.className = 'card-portrait';
    portrait.width = 92;
    portrait.height = 92;
    drawCryptidPortrait(portrait, def.id);

    const nameEl = document.createElement('span');
    nameEl.className = 'card-name';
    nameEl.textContent = def.name;

    const badgeEl = document.createElement('span');
    badgeEl.className = 'card-badge';
    badgeEl.textContent = def.badge;

    const costEl = document.createElement('span');
    costEl.className = 'card-cost';
    costEl.textContent = `🌲 ${def.cost}`;

    btn.append(portrait, nameEl, badgeEl, costEl);
    btn.addEventListener('click', () => {
      sfx.unlock();
      sfx.playUiPop();
      if (placingDefId === def.id) {
        placingDefId = null;
      } else {
        placingDefId = def.id;
        selectedUnitUid = null;
        repositioningUnitUid = null;
        flashHint(`${def.name}: ${def.tagline}`, 3.5);
      }
      syncHud();
    });
    cryptidTrayEl.appendChild(btn);
  }
}

function getDefaultHint(): string {
  if (state.phase === 'victory') {
    return 'Sanctuary saved! The humans only got blurry photos!';
  }
  if (state.phase === 'game_over') {
    return 'Oh no! 4K photo captured! Tap Play Again to try a new layout.';
  }
  if (repositioningUnitUid) {
    return 'Tap a golden tile to move Chupacabra’s roaming camp!';
  }
  if (placingDefId) {
    const def = state.cryptidDefs[placingDefId];
    if (def.archetype === 'infantry') {
      return `Tap a glowing TRAIL tile to place ${def.name}!`;
    }
    if (def.archetype === 'ranged') {
      return `Tap a glowing BLUE grass tile off the trail to place ${def.name}!`;
    }
    return `Tap a glowing GREEN tile to deploy ${def.name} (roams around obstacles!).`;
  }
  if (state.phase === 'prep') {
    return 'Tap any cryptid to move/sell (100% refund!), or press Start Wave!';
  }
  return 'Watch for green camera brackets — Fog Cloud & Mothman blind lenses!';
}

function syncHud(): void {
  const totalWaves = state.map.waves.length;
  const shownWave = Math.min(state.waveIndex + 1, totalWaves);
  waveLabelEl.textContent = `Wave ${shownWave} / ${totalWaves}`;
  pineconeCountEl.textContent = `${state.pinecones}`;

  const clarityRounded = Math.round(state.clarity);
  const clarityLabel =
    clarityRounded <= 10
      ? '144p Safe!'
      : clarityRounded <= 40
        ? 'Blurry'
        : clarityRounded < 100
          ? 'Getting Clear!'
          : '4K EXPOSED!';
  clarityTextEl.textContent = `${clarityRounded}% — ${clarityLabel}`;
  clarityFillEl.style.width = `${clarityRounded}%`;

  hintBannerEl.textContent = customHint ?? getDefaultHint();

  // Sync cryptid tray buttons
  const cards = cryptidTrayEl.querySelectorAll<HTMLButtonElement>('.cryptid-card');
  cards.forEach((card) => {
    const id = card.dataset.defId!;
    const def = state.cryptidDefs[id];
    card.classList.toggle('selected', placingDefId === id);
    card.classList.toggle('unaffordable', state.pinecones < def.cost);
  });

  // Sync Fog Cloud button
  if (state.fogActiveTimer > 0) {
    fogBtn.disabled = true;
    fogBtn.textContent = `🌫️ Fog Active (${Math.ceil(state.fogActiveTimer)}s)`;
  } else if (state.fogCooldown > 0) {
    fogBtn.disabled = true;
    fogBtn.textContent = `🌫️ Fog (${Math.ceil(state.fogCooldown)}s)`;
  } else {
    fogBtn.disabled = state.phase !== 'wave';
    fogBtn.textContent = '🌫️ Fog Cloud!';
  }

  // Sync Wave / Replay button
  if (state.phase === 'prep') {
    const waveDef = state.map.waves[state.waveIndex];
    waveBtn.disabled = false;
    waveBtn.textContent = `▶ Start Wave ${waveDef.waveNumber}`;
  } else if (state.phase === 'wave') {
    waveBtn.disabled = true;
    const remaining = state.enemies.length + state.pendingSpawns.length;
    waveBtn.textContent = `Humans Left: ${remaining}`;
  } else if (state.phase === 'victory' || state.phase === 'game_over') {
    waveBtn.disabled = false;
    waveBtn.textContent = '↻ Play Again';
  } else {
    waveBtn.disabled = true;
    waveBtn.textContent = 'Checking Photo...';
  }

  // Sync Unit Inspector
  const selectedUnit = selectedUnitUid
    ? state.cryptids.find((u) => u.uid === selectedUnitUid) ?? null
    : null;
  if (selectedUnit) {
    const def = state.cryptidDefs[selectedUnit.defId];
    inspectorEl.classList.remove('hidden');
    inspectorNameEl.textContent = def.name;
    inspectorRoleEl.textContent =
      def.archetype === 'cavalry'
        ? 'Cavalry • Auto-roams around obstacles'
        : def.archetype === 'ranged'
          ? 'Ranged • Resets enemy camera focus!'
          : 'Infantry • Splash boulder brawler';

    const refund = getSellRefund(state, selectedUnit);
    sellBtn.textContent =
      state.phase === 'prep' ? `Sell +${refund} (100%)` : `Sell +${refund}`;

    if (def.archetype === 'cavalry') {
      repositionBtn.classList.remove('hidden');
      const onCooldown = state.phase === 'wave' && selectedUnit.repositionTimer > 0;
      repositionBtn.disabled = onCooldown;
      repositionBtn.classList.toggle('active', repositioningUnitUid === selectedUnit.uid);
      repositionBtn.textContent = onCooldown
        ? `Move (${Math.ceil(selectedUnit.repositionTimer)}s)`
        : repositioningUnitUid === selectedUnit.uid
          ? 'Tap Tile...'
          : 'Move Zone';
    } else {
      repositionBtn.classList.add('hidden');
    }
  } else {
    inspectorEl.classList.add('hidden');
  }

  // Show Polaroid modal when entering wave_summary or game_over
  if (
    (state.phase === 'wave_summary' || state.phase === 'game_over') &&
    state.lastPolaroid &&
    polaroidShownForWave !== state.lastPolaroid.waveNumber * 10 + (state.phase === 'game_over' ? 1 : 0)
  ) {
    polaroidShownForWave =
      state.lastPolaroid.waveNumber * 10 + (state.phase === 'game_over' ? 1 : 0);
    openPolaroidModal();
  }
}

function openPolaroidModal(): void {
  const summary = state.lastPolaroid;
  if (!summary) return;

  renderPolaroidSnapshot(polaroidCanvas, summary);
  sfx.playPolaroidEject(summary.stars);
  polaroidHeadlineEl.textContent = `"${summary.headline}"`;
  polaroidStarsEl.textContent =
    summary.stars > 0 ? '⭐'.repeat(summary.stars) : '📸💥';
  polaroidRatingEl.textContent = `${summary.rating} — ${summary.rarity}`;

  if (state.phase === 'game_over') {
    polaroidSubEl.textContent = `Sanctuary Clarity hit 100%! Try Fog Cloud or Mothman to blind cameras.`;
    polaroidContinueBtn.textContent = '↻ Try Again';
  } else {
    const isFinalWave = state.waveIndex + 1 >= state.map.waves.length;
    polaroidSubEl.textContent = `Wave Clarity: ${summary.waveClarity}% • Bonus +${summary.bonusPinecones} 🌲`;
    polaroidContinueBtn.textContent = isFinalWave ? '🏆 Finish Run!' : 'Next Wave →';
  }

  polaroidModal.classList.remove('hidden');
}

function resetGame(): void {
  state = createGameState(mapDef, cryptidDefs, enemyDefs, headlinesData);
  placingDefId = 'bigfoot';
  selectedUnitUid = null;
  repositioningUnitUid = null;
  polaroidShownForWave = null;
  polaroidModal.classList.add('hidden');
  flashHint('Fresh forest! Place Bigfoot on the trail or Mothman off the trail.', 3.2);
  syncHud();
}

function handleCanvasTap(clientX: number, clientY: number): void {
  sfx.unlock();
  const rect = canvas.getBoundingClientRect();
  const relX = clientX - rect.left;
  const relY = clientY - rect.top;
  const col = Math.floor((relX / rect.width) * state.grid.cols);
  const row = Math.floor((relY / rect.height) * state.grid.rows);
  if (col < 0 || col >= state.grid.cols || row < 0 || row >= state.grid.rows) return;

  // 1. Repositioning Cavalry mode?
  if (repositioningUnitUid) {
    const moved = repositionCavalry(state, repositioningUnitUid, col, row);
    if (moved) {
      sfx.playPlaceCryptid();
      flashHint('Chupacabra moved to its new hunting zone!', 2.0);
      repositioningUnitUid = null;
    } else {
      sfx.playErrorBonk();
      const cell = getCell(state.grid, col, row);
      if (cell?.kind === 'obstacle') {
        flashHint('Obstacles block Cavalry! Pick an open glowing tile.', 2.2);
      } else {
        flashHint('Pick one of the golden reachable tiles!', 2.0);
      }
    }
    syncHud();
    return;
  }

  // 2. Did the player tap an existing cryptid?
  const tappedUnit = state.cryptids.find((u) => {
    const dx = u.x - (col + 0.5);
    const dy = u.y - (row + 0.5);
    return (u.anchor.col === col && u.anchor.row === row) || Math.hypot(dx, dy) < 0.65;
  });

  if (tappedUnit) {
    sfx.playUiPop();
    selectedUnitUid = tappedUnit.uid;
    placingDefId = null;
    repositioningUnitUid = null;
    syncHud();
    return;
  }

  // 3. Placing a selected cryptid from tray
  if (placingDefId) {
    const def = state.cryptidDefs[placingDefId];
    if (state.pinecones < def.cost) {
      sfx.playErrorBonk();
      flashHint(`Need ${def.cost} Pinecones for ${def.name}!`, 2.0);
      syncHud();
      return;
    }

    if (!canPlaceCryptid(state.grid, state.cryptids, def, col, row)) {
      sfx.playErrorBonk();
      const cell = getCell(state.grid, col, row);
      if (cell?.kind === 'obstacle') {
        flashHint('A boulder or pine tree is blocking that tile!', 2.2);
      } else if (def.archetype === 'infantry') {
        flashHint(`${def.name} is Infantry — place right on the dirt trail!`, 2.2);
      } else {
        flashHint(`${def.name} goes on glowing grass tiles off the trail!`, 2.2);
      }
      syncHud();
      return;
    }

    const placed = placeCryptid(state, placingDefId, col, row);
    if (placed) {
      sfx.playPlaceCryptid();
      flashHint(`${def.name} is ready to keep it blurry!`, 1.8);
      if (state.pinecones < def.cost) {
        placingDefId = null;
      }
    }
    syncHud();
    return;
  }

  // 4. Tapped empty tile -> clear selection
  selectedUnitUid = null;
  repositioningUnitUid = null;
  syncHud();
}

canvas.addEventListener('pointerdown', (e) => {
  handleCanvasTap(e.clientX, e.clientY);
});

fogBtn.addEventListener('click', () => {
  sfx.unlock();
  if (triggerFogCloud(state)) {
    flashHint('FOG CLOUD! Cameras blinded & Clarity dropped!', 2.2);
    syncHud();
  }
});

waveBtn.addEventListener('click', () => {
  sfx.unlock();
  if (state.phase === 'victory' || state.phase === 'game_over') {
    sfx.playUiPop();
    resetGame();
    return;
  }
  if (state.phase === 'prep') {
    if (state.cryptids.length === 0) {
      sfx.playErrorBonk();
      flashHint('Place at least one cryptid before starting the wave!', 2.4);
      syncHud();
      return;
    }
    placingDefId = null;
    selectedUnitUid = null;
    repositioningUnitUid = null;
    startNextWave(state);
    sfx.playWaveStart();
    const waveDef = state.map.waves[state.waveIndex];
    flashHint(`Wave ${waveDef.waveNumber}: ${waveDef.title}!`, 2.4);
    syncHud();
  }
});

speedBtn.addEventListener('click', () => {
  sfx.unlock();
  sfx.playUiPop();
  speedMultiplier = speedMultiplier === 1 ? 2 : 1;
  speedBtn.textContent = `${speedMultiplier}x`;
  speedBtn.classList.toggle('active', speedMultiplier === 2);
});

function syncMuteButton(): void {
  const muted = sfx.isMuted();
  muteBtn.textContent = muted ? '🔇' : '🔊';
  muteBtn.setAttribute('aria-label', muted ? 'Unmute Sound Effects' : 'Mute Sound Effects');
}

muteBtn.addEventListener('click', () => {
  const muted = sfx.toggleMute();
  syncMuteButton();
  flashHint(muted ? 'Sound OFF 🔇' : 'Sound ON! 🔊', 1.5);
  syncHud();
});

// Ensure first interaction anywhere on mobile/desktop unlocks Web Audio cleanly
const unlockAudioOnce = () => {
  sfx.unlock();
};
window.addEventListener('pointerdown', unlockAudioOnce, { capture: true, passive: true });
window.addEventListener('touchstart', unlockAudioOnce, { capture: true, passive: true });
window.addEventListener('click', unlockAudioOnce, { capture: true });
window.addEventListener('keydown', unlockAudioOnce, { capture: true });

repositionBtn.addEventListener('click', () => {
  sfx.unlock();
  sfx.playUiPop();
  if (!selectedUnitUid) return;
  repositioningUnitUid =
    repositioningUnitUid === selectedUnitUid ? null : selectedUnitUid;
  syncHud();
});

sellBtn.addEventListener('click', () => {
  sfx.unlock();
  if (!selectedUnitUid) return;
  const refund = sellCryptid(state, selectedUnitUid);
  sfx.playSell();
  selectedUnitUid = null;
  repositioningUnitUid = null;
  flashHint(`Refunded +${refund} Pinecones!`, 1.8);
  syncHud();
});

closeInspectorBtn.addEventListener('click', () => {
  sfx.playUiPop();
  selectedUnitUid = null;
  repositioningUnitUid = null;
  syncHud();
});

polaroidContinueBtn.addEventListener('click', () => {
  sfx.unlock();
  sfx.playUiPop();
  polaroidModal.classList.add('hidden');
  if (state.phase === 'game_over') {
    resetGame();
    return;
  }
  acknowledgePolaroid(state);
  if (state.phase === 'victory') {
    const avgClarity = Math.round(
      state.polaroidHistory.reduce((sum, p) => sum + p.waveClarity, 0) /
        Math.max(1, state.polaroidHistory.length),
    );
    flashHint(
      `🏆 VICTORY! Avg Wave Clarity: ${avgClarity}% — Tourists went home empty-handed!`,
      8,
    );
  }
  syncHud();
});

function flushSoundEvents(): void {
  while (state.soundEvents.length > 0) {
    const ev = state.soundEvents.shift()!;
    switch (ev) {
      case 'boulder':
        sfx.playBoulderThump();
        shakeAmount = Math.max(shakeAmount, 0.45);
        break;
      case 'beam':
        sfx.playMothmanZap();
        break;
      case 'claw':
        sfx.playChupacabraSnap();
        break;
      case 'enemy_defeated':
        sfx.playEnemyDefeated();
        break;
      case 'camera_snap':
        sfx.playCameraSnap();
        shakeAmount = Math.max(shakeAmount, 1.0);
        break;
      case 'blinded':
        sfx.playLensBlinded();
        break;
      case 'fog_cloud':
        sfx.playFogCloud();
        shakeAmount = Math.max(shakeAmount, 0.75);
        break;
    }
  }
}

window.addEventListener('resize', resizeCanvas);

// Initialize
preloadPolaroidArt();
buildCryptidTray();
syncMuteButton();
resizeCanvas();
syncHud();

let lastFrame = performance.now();
let totalTime = 0;

function gameLoop(now: number): void {
  const rawDt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  totalTime += rawDt;

  if (hintTimer > 0) {
    hintTimer -= rawDt;
    if (hintTimer <= 0) {
      customHint = null;
    }
  }

  if (shakeAmount > 0) {
    shakeAmount = Math.max(0, shakeAmount - rawDt * 4.5);
  }

  const simDt = rawDt * speedMultiplier;
  stepSimulation(state, simDt);
  flushSoundEvents();

  const cssWidth = parseFloat(canvas.style.width) || 350;
  const cssHeight = parseFloat(canvas.style.height) || 500;
  renderGameCanvas(ctx, cssWidth, cssHeight, state, {
    placingDefId,
    selectedUnitUid,
    repositioningUnitUid,
    timeSeconds: totalTime,
    shakeAmount,
  });

  syncHud();
  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
