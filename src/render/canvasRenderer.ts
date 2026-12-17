import {
  getReachableTiles,
  getValidPlacementTiles,
  getValidRepositionTiles,
} from '../core/grid';
import type {
  ActiveEnemy,
  GameState,
  GridCoord,
  PlacedCryptid,
} from '../core/types';

export interface RenderSelectionState {
  placingDefId: string | null;
  selectedUnitUid: string | null;
  repositioningUnitUid: string | null;
  timeSeconds: number;
}

export function renderGameCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: GameState,
  ui: RenderSelectionState,
): void {
  const { grid } = state;
  const tileW = width / grid.cols;
  const tileH = height / grid.rows;
  const tileSize = Math.min(tileW, tileH);

  ctx.clearRect(0, 0, width, height);

  // 1. Draw base tiles (grass, winding path, entrance, exit, obstacles)
  for (let row = 0; row < grid.rows; row++) {
    for (let col = 0; col < grid.cols; col++) {
      const cell = grid.cells[row][col];
      const x = col * tileW;
      const y = row * tileH;

      // Base lush forest checker grass
      const isAlt = (col + row) % 2 === 0;
      ctx.fillStyle = isAlt ? '#4e8a57' : '#467f4f';
      ctx.fillRect(x, y, tileW + 0.5, tileH + 0.5);

      // Subtle grass tuft detail
      if (cell.kind === 'grass' && (col * 7 + row * 13) % 5 === 0) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.beginPath();
        ctx.arc(x + tileW * 0.3, y + tileH * 0.72, tileSize * 0.07, 0, Math.PI * 2);
        ctx.arc(x + tileW * 0.42, y + tileH * 0.68, tileSize * 0.06, 0, Math.PI * 2);
        ctx.fill();
      }

      if (cell.kind === 'path' || cell.kind === 'entrance' || cell.kind === 'exit') {
        ctx.fillStyle = '#c8a97e';
        ctx.fillRect(x + 1, y + 1, tileW - 2, tileH - 2);
        // Inner warm dirt path texture
        ctx.fillStyle = '#d7ba91';
        ctx.fillRect(x + 4, y + 4, tileW - 8, tileH - 8);
      }

      // Subtle grid lines so placement tiles read cleanly
      ctx.strokeStyle = 'rgba(20, 42, 26, 0.16)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, tileW - 1, tileH - 1);

      if (cell.kind === 'entrance') {
        drawEntranceSign(ctx, x, y, tileW, tileH);
      } else if (cell.kind === 'exit') {
        drawSanctuaryDen(ctx, x, y, tileW, tileH);
      } else if (cell.kind === 'obstacle') {
        if (cell.obstacleKind === 'boulder') {
          drawBoulder(ctx, x, y, tileW, tileH);
        } else {
          drawPineObstacle(ctx, x, y, tileW, tileH);
        }
      }
    }
  }

  // Draw gentle trail direction chevrons between path waypoints
  drawPathChevrons(ctx, state, tileW, tileH);

  // 2. Draw placement / reposition / range highlights
  if (ui.placingDefId) {
    const def = state.cryptidDefs[ui.placingDefId];
    if (def) {
      const validTiles = getValidPlacementTiles(grid, state.cryptids, def);
      const fillColor =
        def.archetype === 'infantry'
          ? 'rgba(255, 209, 102, 0.34)'
          : def.archetype === 'ranged'
            ? 'rgba(116, 198, 255, 0.32)'
            : 'rgba(130, 247, 173, 0.32)';
      const strokeColor =
        def.archetype === 'infantry'
          ? '#ffd166'
          : def.archetype === 'ranged'
            ? '#74c6ff'
            : '#82f7ad';

      for (const tile of validTiles) {
        drawTileHighlight(ctx, tile, tileW, tileH, fillColor, strokeColor, true);
      }
    }
  }

  if (ui.selectedUnitUid) {
    const unit = state.cryptids.find((u) => u.uid === ui.selectedUnitUid);
    if (unit) {
      const def = state.cryptidDefs[unit.defId];
      if (def) {
        // Show Cavalry roam territory (visibly stops around obstacles!)
        if (def.archetype === 'cavalry') {
          const roamTiles = getReachableTiles(grid, unit.anchor, def.roamRadius);
          for (const tile of roamTiles) {
            drawTileHighlight(
              ctx,
              tile,
              tileW,
              tileH,
              'rgba(183, 240, 122, 0.2)',
              'rgba(183, 240, 122, 0.55)',
              false,
            );
          }

          if (ui.repositioningUnitUid === unit.uid) {
            const moveTiles = getValidRepositionTiles(grid, state.cryptids, unit, def);
            for (const tile of moveTiles) {
              drawTileHighlight(
                ctx,
                tile,
                tileW,
                tileH,
                'rgba(255, 230, 109, 0.36)',
                '#ffe66d',
                true,
              );
            }
          }
        }

        // Attack range ring
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.arc(unit.x * tileW, unit.y * tileH, def.range * tileSize, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // 3. Draw Cavalry home camp flags (subtle marker so player knows anchor tile)
  for (const unit of state.cryptids) {
    if (unit.archetype === 'cavalry') {
      const ax = (unit.anchor.col + 0.5) * tileW;
      const ay = (unit.anchor.row + 0.5) * tileH;
      ctx.save();
      ctx.strokeStyle = 'rgba(183, 240, 122, 0.65)';
      ctx.lineWidth = 2;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(ax, ay, tileSize * 0.24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 4. Draw Cryptids
  for (const unit of state.cryptids) {
    drawCryptid(ctx, unit, tileW, tileH, tileSize, ui.timeSeconds, ui.selectedUnitUid === unit.uid);
  }

  // 5. Draw Enemies (Humans)
  for (const enemy of state.enemies) {
    drawEnemy(ctx, state, enemy, tileW, tileH, tileSize, ui.timeSeconds);
  }

  // 6. Draw Camera Focus Brackets over targeted cryptids!
  for (const enemy of state.enemies) {
    if (!enemy.focusing || !enemy.focusTargetUid) continue;
    const def = state.enemyDefs[enemy.defId];
    const target = state.cryptids.find((c) => c.uid === enemy.focusTargetUid);
    if (!def || !target) continue;

    const progress = Math.min(1, enemy.focusProgress / def.focusDuration);
    drawFocusBracket(
      ctx,
      enemy.x * tileW,
      enemy.y * tileH,
      target.x * tileW,
      target.y * tileH,
      tileSize,
      progress,
    );
  }

  // 7. Draw Projectiles
  for (const proj of state.projectiles) {
    const px = proj.x * tileW;
    const py = proj.y * tileH;
    ctx.save();
    if (proj.kind === 'beam') {
      ctx.strokeStyle = '#ff5964';
      ctx.lineWidth = 4;
      ctx.shadowColor = '#ff5964';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(proj.fromX * tileW, proj.fromY * tileH);
      ctx.lineTo(proj.toX * tileW, proj.toY * tileH);
      ctx.stroke();
      ctx.strokeStyle = '#fff3b0';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else if (proj.kind === 'boulder') {
      const arcLift = Math.sin(proj.progress * Math.PI) * tileSize * 0.45;
      ctx.fillStyle = '#6c757d';
      ctx.beginPath();
      ctx.arc(px, py - arcLift, tileSize * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8cb369';
      ctx.beginPath();
      ctx.arc(px - 3, py - arcLift - 2, tileSize * 0.08, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#b7f07a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(proj.toX * tileW, proj.toY * tileH, tileSize * 0.28, -0.8, 0.8);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 8. Draw Visual Effects (splash rings, camera flashes, floating text)
  for (const fx of state.effects) {
    const t = Math.min(1, fx.timer / fx.duration);
    const alpha = 1 - t;
    const fxX = fx.x * tileW;
    const fxY = fx.y * tileH;
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);

    if (fx.kind === 'splash') {
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(fxX, fxY, (fx.radius ?? 1) * tileSize * (0.4 + 0.6 * t), 0, Math.PI * 2);
      ctx.stroke();
    } else if (fx.kind === 'camera_snap') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.beginPath();
      ctx.arc(fxX, fxY, tileSize * (0.3 + 0.9 * t), 0, Math.PI * 2);
      ctx.fill();
      if (fx.text) {
        drawFloatingLabel(ctx, fx.text, fxX, fxY - t * 28, fx.color);
      }
    } else if (fx.text) {
      drawFloatingLabel(ctx, fx.text, fxX, fxY - t * 24, fx.color);
    }

    ctx.restore();
  }

  // 9. Active Fog Cloud atmospheric mist
  if (state.fogActiveTimer > 0) {
    const intensity = Math.min(1, state.fogActiveTimer / 0.8);
    ctx.save();
    ctx.fillStyle = `rgba(216, 243, 220, ${0.26 * intensity})`;
    ctx.fillRect(0, 0, width, height);

    for (let i = 0; i < 6; i++) {
      const drift = ((ui.timeSeconds * 35 + i * 90) % (width + 120)) - 60;
      const cy = ((i + 0.7) / 6) * height;
      ctx.fillStyle = `rgba(235, 250, 240, ${0.22 * intensity})`;
      ctx.beginPath();
      ctx.ellipse(drift, cy, 74, 30, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawTileHighlight(
  ctx: CanvasRenderingContext2D,
  tile: GridCoord,
  tileW: number,
  tileH: number,
  fill: string,
  stroke: string,
  dashed: boolean,
): void {
  const x = tile.col * tileW;
  const y = tile.row * tileH;
  ctx.save();
  ctx.fillStyle = fill;
  ctx.fillRect(x + 2, y + 2, tileW - 4, tileH - 4);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2;
  if (dashed) ctx.setLineDash([4, 3]);
  ctx.strokeRect(x + 3, y + 3, tileW - 6, tileH - 6);
  ctx.restore();
}

function drawEntranceSign(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  ctx.save();
  ctx.fillStyle = '#3d5a45';
  ctx.fillRect(x + 4, y + 4, w - 8, h - 8);
  ctx.fillStyle = '#ffe66d';
  ctx.font = `800 ${Math.max(9, Math.floor(w * 0.21))}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TRAIL', x + w / 2, y + h * 0.42);
  ctx.fillText('▼', x + w / 2, y + h * 0.74);
  ctx.restore();
}

function drawSanctuaryDen(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  ctx.save();
  ctx.fillStyle = '#2b2d42';
  ctx.beginPath();
  ctx.roundRect(x + 4, y + 6, w - 8, h - 10, 10);
  ctx.fill();
  // Cute wooden "KEEP OUT" plank
  ctx.fillStyle = '#a47148';
  ctx.fillRect(x + 6, y + h * 0.52, w - 12, h * 0.34);
  ctx.fillStyle = '#fff8e7';
  ctx.font = `900 ${Math.max(8, Math.floor(w * 0.19))}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('DEN', x + w / 2, y + h * 0.32);
  ctx.fillStyle = '#2b1d12';
  ctx.font = `800 ${Math.max(7, Math.floor(w * 0.15))}px system-ui, sans-serif`;
  ctx.fillText('NO PICS', x + w / 2, y + h * 0.69);
  ctx.restore();
}

function drawBoulder(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const r = Math.min(w, h) * 0.36;
  ctx.save();
  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(cx + 2, cy + r * 0.72, r * 0.95, r * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  // Rock body
  ctx.fillStyle = '#7c858b';
  ctx.beginPath();
  ctx.moveTo(cx - r, cy + r * 0.3);
  ctx.lineTo(cx - r * 0.75, cy - r * 0.65);
  ctx.lineTo(cx + r * 0.15, cy - r * 0.85);
  ctx.lineTo(cx + r * 0.95, cy - r * 0.25);
  ctx.lineTo(cx + r * 0.85, cy + r * 0.55);
  ctx.lineTo(cx - r * 0.6, cy + r * 0.65);
  ctx.closePath();
  ctx.fill();
  // Light highlight facet + moss
  ctx.fillStyle = '#9aa3a8';
  ctx.beginPath();
  ctx.arc(cx - r * 0.25, cy - r * 0.25, r * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#70a957';
  ctx.beginPath();
  ctx.ellipse(cx + r * 0.15, cy - r * 0.52, r * 0.4, r * 0.2, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPineObstacle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const r = Math.min(w, h) * 0.38;
  ctx.save();
  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.24)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.8, r * 0.75, r * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  // Trunk
  ctx.fillStyle = '#5c3d2e';
  ctx.fillRect(cx - r * 0.18, cy + r * 0.25, r * 0.36, r * 0.58);
  // Layered cartoon pine triangles
  ctx.fillStyle = '#1f5434';
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 0.95);
  ctx.lineTo(cx - r * 0.9, cy + r * 0.45);
  ctx.lineTo(cx + r * 0.9, cy + r * 0.45);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#2d6e46';
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 1.02);
  ctx.lineTo(cx - r * 0.68, cy - r * 0.05);
  ctx.lineTo(cx + r * 0.68, cy - r * 0.05);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPathChevrons(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  tileW: number,
  tileH: number,
): void {
  const path = state.grid.path;
  ctx.save();
  ctx.strokeStyle = 'rgba(130, 95, 58, 0.32)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (let i = 1; i < path.length - 1; i += 3) {
    const curr = path[i];
    const next = path[i + 1];
    const cx = (curr.col + 0.5) * tileW;
    const cy = (curr.row + 0.5) * tileH;
    const angle = Math.atan2(next.row - curr.row, next.col - curr.col);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(-4, -5);
    ctx.lineTo(4, 0);
    ctx.lineTo(-4, 5);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawCryptid(
  ctx: CanvasRenderingContext2D,
  unit: PlacedCryptid,
  tileW: number,
  tileH: number,
  tileSize: number,
  timeSeconds: number,
  isSelected: boolean,
): void {
  const cx = unit.x * tileW;
  const bob = Math.sin(timeSeconds * 4 + unit.anchor.col) * 2;
  const punch = unit.attackAnimTimer > 0 ? Math.sin((unit.attackAnimTimer / 0.22) * Math.PI) * 5 : 0;
  const cy = unit.y * tileH + bob - punch;
  const r = tileSize * 0.34;

  ctx.save();

  if (isSelected) {
    ctx.strokeStyle = '#ffe66d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, unit.y * tileH, r * 1.25, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Drop shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.beginPath();
  ctx.ellipse(cx, unit.y * tileH + r * 0.72, r * 0.85, r * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();

  if (unit.defId === 'bigfoot') {
    // Big fluffy brown brawler
    ctx.fillStyle = '#6f4525';
    ctx.beginPath();
    ctx.roundRect(cx - r * 0.85, cy - r * 0.75, r * 1.7, r * 1.55, r * 0.65);
    ctx.fill();
    // Face patch
    ctx.fillStyle = '#c99364';
    ctx.beginPath();
    ctx.ellipse(cx, cy - r * 0.1, r * 0.56, r * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    // Eyes & goofy grin
    ctx.fillStyle = '#1b1b1b';
    ctx.beginPath();
    ctx.arc(cx - r * 0.2, cy - r * 0.18, r * 0.11, 0, Math.PI * 2);
    ctx.arc(cx + r * 0.2, cy - r * 0.18, r * 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3b2010';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy + r * 0.02, r * 0.22, 0.15, Math.PI - 0.15);
    ctx.stroke();
    // Little forest leaf on head
    ctx.fillStyle = '#8ac926';
    ctx.beginPath();
    ctx.ellipse(cx + r * 0.15, cy - r * 0.82, r * 0.28, r * 0.13, -0.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (unit.defId === 'mothman') {
    // Fluttering wings
    const wingFlap = Math.sin(timeSeconds * 11) * 0.18;
    ctx.fillStyle = '#4f4670';
    ctx.save();
    ctx.translate(cx, cy);
    ctx.beginPath();
    ctx.ellipse(-r * 0.78, 0, r * 0.55, r * 0.85, -0.35 + wingFlap, 0, Math.PI * 2);
    ctx.ellipse(r * 0.78, 0, r * 0.55, r * 0.85, 0.35 - wingFlap, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Fuzzy body
    ctx.fillStyle = '#2d2744';
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 0.62, r * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cute fuzzy antennae
    ctx.strokeStyle = '#c8b6ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.2, cy - r * 0.68);
    ctx.quadraticCurveTo(cx - r * 0.45, cy - r * 1.15, cx - r * 0.65, cy - r * 1.0);
    ctx.moveTo(cx + r * 0.2, cy - r * 0.68);
    ctx.quadraticCurveTo(cx + r * 0.45, cy - r * 1.15, cx + r * 0.65, cy - r * 1.0);
    ctx.stroke();
    // Iconic glowing red eyes!
    ctx.fillStyle = '#ff4d6d';
    ctx.shadowColor = '#ff4d6d';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(cx - r * 0.22, cy - r * 0.14, r * 0.18, 0, Math.PI * 2);
    ctx.arc(cx + r * 0.22, cy - r * 0.14, r * 0.18, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Chupacabra (spiky fast green prowler!)
    ctx.fillStyle = '#2d8a61';
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.08, r * 0.82, r * 0.66, 0, 0, Math.PI * 2);
    ctx.fill();
    // Pointy ears & dorsal spikes
    ctx.fillStyle = '#b7f07a';
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.55, cy - r * 0.35);
    ctx.lineTo(cx - r * 0.75, cy - r * 0.98);
    ctx.lineTo(cx - r * 0.15, cy - r * 0.52);
    ctx.moveTo(cx + r * 0.55, cy - r * 0.35);
    ctx.lineTo(cx + r * 0.75, cy - r * 0.98);
    ctx.lineTo(cx + r * 0.15, cy - r * 0.52);
    ctx.fill();
    // Mischievous glowing eyes
    ctx.fillStyle = '#ffe66d';
    ctx.beginPath();
    ctx.arc(cx - r * 0.24, cy - r * 0.05, r * 0.15, 0, Math.PI * 2);
    ctx.arc(cx + r * 0.24, cy - r * 0.05, r * 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1b1b1b';
    ctx.beginPath();
    ctx.arc(cx - r * 0.24, cy - r * 0.05, r * 0.07, 0, Math.PI * 2);
    ctx.arc(cx + r * 0.24, cy - r * 0.05, r * 0.07, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawEnemy(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  enemy: ActiveEnemy,
  tileW: number,
  tileH: number,
  tileSize: number,
  timeSeconds: number,
): void {
  const def = state.enemyDefs[enemy.defId];
  if (!def) return;

  const cx = enemy.x * tileW;
  const waddle = enemy.focusing ? 0 : Math.sin(timeSeconds * 10 + enemy.pathIndex) * 2;
  const cy = enemy.y * tileH + waddle;
  const r = tileSize * 0.27;

  ctx.save();

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(cx, enemy.y * tileH + r * 0.85, r * 0.8, r * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Body / shirt
  ctx.fillStyle = enemy.hitFlashTimer > 0 ? '#ffffff' : def.color;
  ctx.beginPath();
  ctx.roundRect(cx - r * 0.72, cy - r * 0.2, r * 1.44, r * 1.0, r * 0.4);
  ctx.fill();

  // Head
  ctx.fillStyle = '#ffd6b0';
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.45, r * 0.5, 0, Math.PI * 2);
  ctx.fill();

  // Distinct headgear / camera props so every enemy reads at a glance
  if (enemy.defId === 'tourist') {
    // Sun hat + selfie stick
    ctx.fillStyle = '#ffe66d';
    ctx.beginPath();
    ctx.ellipse(cx, cy - r * 0.78, r * 0.75, r * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.55, cy);
    ctx.lineTo(cx + r * 1.15, cy - r * 0.7);
    ctx.stroke();
    ctx.fillStyle = '#111';
    ctx.fillRect(cx + r * 1.0, cy - r * 0.92, r * 0.36, r * 0.28);
  } else if (enemy.defId === 'blogger') {
    // Tinfoil / beanie hat + LIVE badge
    ctx.fillStyle = '#cfd8dc';
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.48, cy - r * 0.7);
    ctx.lineTo(cx, cy - r * 1.25);
    ctx.lineTo(cx + r * 0.48, cy - r * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ff2a55';
    ctx.beginPath();
    ctx.arc(cx + r * 0.85, cy - r * 0.4, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Telephoto Birdwatcher: big dark telephoto lens!
    ctx.fillStyle = '#264653';
    ctx.beginPath();
    ctx.ellipse(cx, cy - r * 0.82, r * 0.6, r * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1d1d1d';
    ctx.fillRect(cx + r * 0.25, cy - r * 0.35, r * 1.05, r * 0.42);
    ctx.fillStyle = enemy.focusing ? '#52ff88' : '#74c6ff';
    ctx.beginPath();
    ctx.arc(cx + r * 1.28, cy - r * 0.14, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }

  // Slow indicator ring
  if (enemy.slowTimer > 0) {
    ctx.strokeStyle = '#90e0ef';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, enemy.y * tileH, r * 1.15, 0, Math.PI * 2);
    ctx.stroke();
  }

  // HP Bar
  const barW = tileSize * 0.62;
  const barH = 5;
  const hpRatio = Math.max(0, enemy.hp / enemy.maxHp);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fillRect(cx - barW / 2, cy - r * 1.55, barW, barH);
  ctx.fillStyle = hpRatio > 0.5 ? '#70e000' : hpRatio > 0.25 ? '#ffbe0b' : '#ff595e';
  ctx.fillRect(cx - barW / 2 + 1, cy - r * 1.55 + 1, (barW - 2) * hpRatio, barH - 2);

  ctx.restore();
}

function drawFocusBracket(
  ctx: CanvasRenderingContext2D,
  fromX: number,
  fromY: number,
  targetX: number,
  targetY: number,
  tileSize: number,
  progress: number,
): void {
  ctx.save();
  // Faint sightline from Birdwatcher to cryptid
  ctx.strokeStyle = progress > 0.75 ? 'rgba(255, 89, 100, 0.65)' : 'rgba(82, 255, 136, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(fromX, fromY);
  ctx.lineTo(targetX, targetY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Tightening camera viewfinder corners!
  const boxHalf = tileSize * (0.68 - 0.34 * progress);
  const corner = tileSize * 0.16;
  ctx.strokeStyle = progress > 0.75 ? '#ff4d6d' : '#52ff88';
  ctx.lineWidth = 3;

  const corners: Array<[number, number, number, number]> = [
    [-1, -1, 1, 1],
    [1, -1, -1, 1],
    [-1, 1, 1, -1],
    [1, 1, -1, -1],
  ];
  for (const [sx, sy, dx, dy] of corners) {
    const x0 = targetX + sx * boxHalf;
    const y0 = targetY + sy * boxHalf;
    ctx.beginPath();
    ctx.moveTo(x0, y0 + dy * corner);
    ctx.lineTo(x0, y0);
    ctx.lineTo(x0 + dx * corner, y0);
    ctx.stroke();
  }

  ctx.restore();
}

function drawFloatingLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
): void {
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.75)';
  ctx.lineWidth = 3;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}
