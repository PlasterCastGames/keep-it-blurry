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
import {
  drawBigfootSprite,
  drawChupacabraSprite,
  drawMothmanSprite,
} from './cryptidArt';

const INK = '#1c1815';

export interface RenderSelectionState {
  placingDefId: string | null;
  selectedUnitUid: string | null;
  repositioningUnitUid: string | null;
  timeSeconds: number;
  shakeAmount: number;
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

  ctx.save();
  ctx.clearRect(0, 0, width, height);

  // Punchy cartoon micro-shake on impacts / camera flashes
  if (ui.shakeAmount > 0.05) {
    const sx = (Math.sin(ui.timeSeconds * 73) * ui.shakeAmount) * 4;
    const sy = (Math.cos(ui.timeSeconds * 61) * ui.shakeAmount) * 4;
    ctx.translate(sx, sy);
  }

  // 1. Lush sunlit meadow backdrop
  const meadowGrad = ctx.createLinearGradient(0, 0, 0, height);
  meadowGrad.addColorStop(0, '#5ea95c');
  meadowGrad.addColorStop(0.5, '#4b9550');
  meadowGrad.addColorStop(1, '#3b7c46');
  ctx.fillStyle = meadowGrad;
  ctx.fillRect(0, 0, width, height);

  // Soft tile grid variation + cute woodland ground details (flowers, clover, mushrooms)
  for (let row = 0; row < grid.rows; row++) {
    for (let col = 0; col < grid.cols; col++) {
      const cell = grid.cells[row][col];
      const x = col * tileW;
      const y = row * tileH;

      if ((col + row) % 2 === 0) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.055)';
        ctx.fillRect(x, y, tileW, tileH);
      }

      // Subtle rounded tile inset for crisp tactical grid readability
      ctx.strokeStyle = 'rgba(21, 51, 29, 0.14)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, tileW - 1, tileH - 1);

      if (cell.kind === 'grass') {
        drawWoodlandDecor(ctx, col, row, x, y, tileW, tileH, ui.timeSeconds);
      }
    }
  }

  // 2. Smooth continuous winding forest dirt trail!
  drawWindingTrail(ctx, state, tileW, tileH, tileSize, ui.timeSeconds);

  // 3. Entrance signpost, Sanctuary Den, and Cel-Shaded Obstacles
  for (let row = 0; row < grid.rows; row++) {
    for (let col = 0; col < grid.cols; col++) {
      const cell = grid.cells[row][col];
      const x = col * tileW;
      const y = row * tileH;
      if (cell.kind === 'entrance') {
        drawEntranceSign(ctx, x, y, tileW, tileH);
      } else if (cell.kind === 'exit') {
        drawSanctuaryDen(ctx, x, y, tileW, tileH, ui.timeSeconds);
      } else if (cell.kind === 'obstacle') {
        if (cell.obstacleKind === 'boulder') {
          drawBoulder(ctx, x, y, tileW, tileH);
        } else {
          drawPineObstacle(ctx, x, y, tileW, tileH, col + row * 3, ui.timeSeconds);
        }
      }
    }
  }

  // 4. Placement / Reposition / Range highlights
  if (ui.placingDefId) {
    const def = state.cryptidDefs[ui.placingDefId];
    if (def) {
      const validTiles = getValidPlacementTiles(grid, state.cryptids, def);
      const pulse = 0.25 + Math.sin(ui.timeSeconds * 5) * 0.08;
      const fillColor =
        def.archetype === 'infantry'
          ? `rgba(255, 214, 102, ${pulse + 0.1})`
          : def.archetype === 'ranged'
            ? `rgba(116, 208, 255, ${pulse + 0.08})`
            : `rgba(138, 245, 168, ${pulse + 0.08})`;
      const strokeColor =
        def.archetype === 'infantry'
          ? '#ffd166'
          : def.archetype === 'ranged'
            ? '#74d0ff'
            : '#8af5a8';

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
        if (def.archetype === 'cavalry') {
          const roamTiles = getReachableTiles(grid, unit.anchor, def.roamRadius);
          for (const tile of roamTiles) {
            drawTileHighlight(
              ctx,
              tile,
              tileW,
              tileH,
              'rgba(183, 240, 122, 0.22)',
              'rgba(183, 240, 122, 0.65)',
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
                'rgba(255, 230, 109, 0.42)',
                '#ffe66d',
                true,
              );
            }
          }
        }

        // Crisp attack range ring
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(unit.x * tileW, unit.y * tileH, def.range * tileSize, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // 5. Cavalry camp markers
  for (const unit of state.cryptids) {
    if (unit.archetype === 'cavalry') {
      const ax = (unit.anchor.col + 0.5) * tileW;
      const ay = (unit.anchor.row + 0.5) * tileH;
      ctx.save();
      ctx.strokeStyle = 'rgba(183, 240, 122, 0.72)';
      ctx.fillStyle = 'rgba(183, 240, 122, 0.14)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(ax, ay, tileSize * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  // 6. Depth-sorted entities (cryptids + enemies sorted by Y so lower units overlap cleanly!)
  type DrawItem =
    | { kind: 'cryptid'; y: number; unit: PlacedCryptid }
    | { kind: 'enemy'; y: number; enemy: ActiveEnemy };
  const entities: DrawItem[] = [
    ...state.cryptids.map((unit) => ({ kind: 'cryptid' as const, y: unit.y, unit })),
    ...state.enemies.map((enemy) => ({ kind: 'enemy' as const, y: enemy.y, enemy })),
  ];
  entities.sort((a, b) => a.y - b.y);

  for (const item of entities) {
    if (item.kind === 'cryptid') {
      drawPlacedCryptid(
        ctx,
        item.unit,
        tileW,
        tileH,
        tileSize,
        ui.timeSeconds,
        ui.selectedUnitUid === item.unit.uid,
      );
    } else {
      drawEnemy(ctx, state, item.enemy, tileW, tileH, tileSize, ui.timeSeconds);
    }
  }

  // 7. Dramatic Camera Focus Viewfinder Brackets!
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
      ui.timeSeconds,
    );
  }

  // 8. Projectiles (glowing twin eye-beams, spinning mossy boulders, neon claw slashes!)
  for (const proj of state.projectiles) {
    const px = proj.x * tileW;
    const py = proj.y * tileH;
    ctx.save();
    if (proj.kind === 'beam') {
      const fx = proj.fromX * tileW;
      const fy = proj.fromY * tileH - tileSize * 0.08;
      const tx = proj.toX * tileW;
      const ty = proj.toY * tileH;
      ctx.strokeStyle = '#ff2a55';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.shadowColor = '#ff4d6d';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(tx, ty);
      ctx.stroke();

      ctx.strokeStyle = '#fff5c0';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Impact star sparkle
      ctx.fillStyle = '#fff5c0';
      ctx.beginPath();
      ctx.arc(tx, ty, tileSize * 0.14 * (1 - proj.progress * 0.5), 0, Math.PI * 2);
      ctx.fill();
    } else if (proj.kind === 'boulder') {
      const arcLift = Math.sin(proj.progress * Math.PI) * tileSize * 0.55;
      // Ground shadow under flying boulder
      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.beginPath();
      ctx.ellipse(px, py + tileSize * 0.08, tileSize * 0.16, tileSize * 0.08, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(px, py - arcLift);
      ctx.rotate(proj.progress * Math.PI * 3);
      ctx.fillStyle = '#7e888f';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, tileSize * 0.19, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#8ac926';
      ctx.beginPath();
      ctx.arc(-tileSize * 0.06, -tileSize * 0.06, tileSize * 0.08, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Triple glowing Chupacabra claw slash!
      const tx = proj.toX * tileW;
      const ty = proj.toY * tileH;
      ctx.strokeStyle = '#b7f07a';
      ctx.shadowColor = '#70e000';
      ctx.shadowBlur = 8;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      for (const offset of [-5, 0, 5]) {
        ctx.beginPath();
        ctx.arc(tx + offset, ty, tileSize * 0.3, -0.85, 0.85);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // 9. Juicy Visual Effects (pebble splash rings, shutter flashes, bold comic floating labels)
  for (const fx of state.effects) {
    const t = Math.min(1, fx.timer / fx.duration);
    const alpha = 1 - t * t;
    const fxX = fx.x * tileW;
    const fxY = fx.y * tileH;
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);

    if (fx.kind === 'splash') {
      const rad = (fx.radius ?? 1) * tileSize * (0.35 + 0.65 * t);
      ctx.strokeStyle = '#d9ed92';
      ctx.lineWidth = 4 * (1 - t) + 1;
      ctx.beginPath();
      ctx.arc(fxX, fxY, rad, 0, Math.PI * 2);
      ctx.stroke();

      // Little bouncing dust pebbles!
      ctx.fillStyle = '#e9c46a';
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2 + 0.3;
        ctx.beginPath();
        ctx.arc(fxX + Math.cos(ang) * rad * 0.85, fxY + Math.sin(ang) * rad * 0.85, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (fx.kind === 'camera_snap') {
      const flashGrad = ctx.createRadialGradient(fxX, fxY, 2, fxX, fxY, tileSize * (0.5 + 1.1 * t));
      flashGrad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      flashGrad.addColorStop(0.5, 'rgba(255, 235, 160, 0.5)');
      flashGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = flashGrad;
      ctx.beginPath();
      ctx.arc(fxX, fxY, tileSize * (0.5 + 1.1 * t), 0, Math.PI * 2);
      ctx.fill();
      if (fx.text) {
        drawFloatingLabel(ctx, fx.text, fxX, fxY - t * 30, fx.color);
      }
    } else if (fx.text) {
      drawFloatingLabel(ctx, fx.text, fxX, fxY - t * 26, fx.color);
    }

    ctx.restore();
  }

  // 10. Ambient sunlit rays & drifting golden forest fireflies
  drawAmbientForestLight(ctx, width, height, ui.timeSeconds);

  // 11. Swirling Fog Cloud atmospheric mist
  if (state.fogActiveTimer > 0) {
    const intensity = Math.min(1, state.fogActiveTimer / 0.8);
    ctx.save();
    ctx.fillStyle = `rgba(220, 248, 232, ${0.28 * intensity})`;
    ctx.fillRect(0, 0, width, height);

    for (let i = 0; i < 7; i++) {
      const drift = ((ui.timeSeconds * 42 + i * 85) % (width + 150)) - 75;
      const cy = ((i + 0.6) / 7) * height;
      const puffGrad = ctx.createRadialGradient(drift, cy, 8, drift, cy, 78);
      puffGrad.addColorStop(0, `rgba(245, 255, 250, ${0.42 * intensity})`);
      puffGrad.addColorStop(1, 'rgba(245, 255, 250, 0)');
      ctx.fillStyle = puffGrad;
      ctx.beginPath();
      ctx.ellipse(drift, cy, 82, 36, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.restore();
}

function drawWoodlandDecor(
  ctx: CanvasRenderingContext2D,
  col: number,
  row: number,
  x: number,
  y: number,
  w: number,
  h: number,
  timeSeconds: number,
): void {
  const hash = (col * 31 + row * 17) % 11;
  if (hash === 0 || hash === 5) {
    // Tiny swaying sunlit wildflower
    const sway = Math.sin(timeSeconds * 2.5 + col + row) * 1.5;
    const fx = x + w * (hash === 0 ? 0.26 : 0.74);
    const fy = y + h * (hash === 0 ? 0.72 : 0.28);
    ctx.fillStyle = hash === 0 ? '#fff3b0' : '#ffd6e0';
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.arc(fx + sway + Math.cos(ang) * 2.6, fy + Math.sin(ang) * 2.6, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffb703';
    ctx.beginPath();
    ctx.arc(fx + sway, fy, 1.9, 0, Math.PI * 2);
    ctx.fill();
  } else if (hash === 3) {
    // Cute tiny red forest mushroom
    const mx = x + w * 0.76;
    const my = y + h * 0.76;
    ctx.fillStyle = '#f5ebe0';
    ctx.fillRect(mx - 2, my - 1, 4, 5);
    ctx.fillStyle = '#e63946';
    ctx.beginPath();
    ctx.arc(mx, my - 1, 5, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(mx - 1.5, my - 3.5, 1.1, 0, Math.PI * 2);
    ctx.arc(mx + 2, my - 2.8, 0.9, 0, Math.PI * 2);
    ctx.fill();
  } else if (hash === 7) {
    // Subtle dark-green grass blades
    ctx.strokeStyle = 'rgba(27, 67, 50, 0.35)';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    const gx = x + w * 0.3;
    const gy = y + h * 0.6;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx - 3, gy - 6);
    ctx.moveTo(gx + 3, gy);
    ctx.lineTo(gx + 5, gy - 5);
    ctx.stroke();
  }
}

function drawWindingTrail(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  tileW: number,
  tileH: number,
  tileSize: number,
  timeSeconds: number,
): void {
  const path = state.grid.path;
  if (path.length < 2) return;

  const tracePath = () => {
    ctx.beginPath();
    ctx.moveTo((path[0].col + 0.5) * tileW, (path[0].row + 0.5) * tileH);
    for (let i = 1; i < path.length; i++) {
      ctx.lineTo((path[i].col + 0.5) * tileW, (path[i].row + 0.5) * tileH);
    }
  };

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Soft grassy shadow edge
  ctx.strokeStyle = 'rgba(24, 54, 30, 0.38)';
  ctx.lineWidth = tileSize * 0.96;
  tracePath();
  ctx.stroke();

  // Warm earthy rim border
  ctx.strokeStyle = '#9c6e44';
  ctx.lineWidth = tileSize * 0.86;
  tracePath();
  ctx.stroke();

  // Sunlit sandy trail surface
  ctx.strokeStyle = '#dfc092';
  ctx.lineWidth = tileSize * 0.72;
  tracePath();
  ctx.stroke();

  // Lighter worn middle track
  ctx.strokeStyle = '#edd4ab';
  ctx.lineWidth = tileSize * 0.42;
  tracePath();
  ctx.stroke();

  // Animated subtle trail direction dashes (helps a 9yo instantly trace where tourists walk!)
  ctx.strokeStyle = 'rgba(138, 92, 52, 0.34)';
  ctx.lineWidth = 2.4;
  ctx.setLineDash([6, 14]);
  ctx.lineDashOffset = -timeSeconds * 14;
  tracePath();
  ctx.stroke();
  ctx.setLineDash([]);

  // Cute pebbles scattered along the path
  ctx.fillStyle = 'rgba(130, 92, 56, 0.28)';
  for (let i = 1; i < path.length - 1; i += 2) {
    const px = (path[i].col + 0.5) * tileW;
    const py = (path[i].row + 0.5) * tileH;
    const ox = ((i * 11) % 7 - 3) * (tileSize * 0.08);
    const oy = ((i * 7) % 5 - 2) * (tileSize * 0.08);
    ctx.beginPath();
    ctx.ellipse(px + ox, py + oy, 3.2, 2.2, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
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
  ctx.beginPath();
  ctx.roundRect(x + 3, y + 3, tileW - 6, tileH - 6, 8);
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2.2;
  if (dashed) ctx.setLineDash([5, 3]);
  ctx.stroke();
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
  // Wooden park sign posts
  ctx.fillStyle = '#5c3a21';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.fillRect(x + w * 0.18, y + h * 0.5, w * 0.12, h * 0.4);
  ctx.strokeRect(x + w * 0.18, y + h * 0.5, w * 0.12, h * 0.4);
  ctx.fillRect(x + w * 0.7, y + h * 0.5, w * 0.12, h * 0.4);
  ctx.strokeRect(x + w * 0.7, y + h * 0.5, w * 0.12, h * 0.4);

  // Park signboard
  const boardGrad = ctx.createLinearGradient(x, y + h * 0.1, x, y + h * 0.65);
  boardGrad.addColorStop(0, '#9c6644');
  boardGrad.addColorStop(1, '#7f4f24');
  ctx.fillStyle = boardGrad;
  ctx.beginPath();
  ctx.roundRect(x + 3, y + h * 0.12, w - 6, h * 0.52, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fff3b0';
  ctx.font = `900 ${Math.max(8, Math.floor(w * 0.19))}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TRAIL', x + w / 2, y + h * 0.32);
  ctx.fillStyle = '#ffd166';
  ctx.fillText('▼', x + w / 2, y + h * 0.52);
  ctx.restore();
}

function drawSanctuaryDen(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  timeSeconds: number,
): void {
  const cx = x + w / 2;
  ctx.save();
  // Cozy mossy stone cave arch
  ctx.fillStyle = '#4a5759';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(x + 3, y + 4, w - 6, h - 8, [16, 16, 6, 6]);
  ctx.fill();
  ctx.stroke();

  // Warm mysterious cave interior
  ctx.fillStyle = '#1b1d2b';
  ctx.beginPath();
  ctx.roundRect(x + 9, y + h * 0.22, w - 18, h * 0.52, [12, 12, 4, 4]);
  ctx.fill();

  // Flickering warm lantern glow inside den
  const glow = 0.75 + Math.sin(timeSeconds * 6) * 0.15;
  ctx.fillStyle = `rgba(255, 209, 102, ${glow})`;
  ctx.beginPath();
  ctx.arc(cx, y + h * 0.36, Math.min(w, h) * 0.11, 0, Math.PI * 2);
  ctx.fill();

  // Cheeky wooden "NO PICS!" sign nailed across bottom
  ctx.fillStyle = '#c68b59';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(x + 4, y + h * 0.58, w - 8, h * 0.32, 4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#24140a';
  ctx.font = `900 ${Math.max(7, Math.floor(w * 0.17))}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('NO PICS!', cx, y + h * 0.75);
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
  const r = Math.min(w, h) * 0.38;
  ctx.save();

  // Soft ground shadow
  ctx.fillStyle = 'rgba(14, 34, 20, 0.32)';
  ctx.beginPath();
  ctx.ellipse(cx + 2, cy + r * 0.72, r * 1.02, r * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cute fern fronds behind boulder
  ctx.fillStyle = '#40916c';
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.72, cy + r * 0.45, r * 0.32, r * 0.14, -0.5, 0, Math.PI * 2);
  ctx.ellipse(cx + r * 0.74, cy + r * 0.45, r * 0.3, r * 0.14, 0.5, 0, Math.PI * 2);
  ctx.fill();

  // Cel-shaded chunky rock body
  const rockGrad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  rockGrad.addColorStop(0, '#a8b3b9');
  rockGrad.addColorStop(0.55, '#7c878e');
  rockGrad.addColorStop(1, '#586268');
  ctx.fillStyle = rockGrad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.92, cy + r * 0.34);
  ctx.quadraticCurveTo(cx - r * 0.9, cy - r * 0.62, cx - r * 0.1, cy - r * 0.8);
  ctx.quadraticCurveTo(cx + r * 0.82, cy - r * 0.72, cx + r * 0.92, cy + r * 0.25);
  ctx.quadraticCurveTo(cx + r * 0.7, cy + r * 0.68, cx - r * 0.55, cy + r * 0.66);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sunlit glossy highlight + bright moss cap
  ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.32, cy - r * 0.22, r * 0.28, r * 0.16, -0.45, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#80b918';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(cx + r * 0.12, cy - r * 0.5, r * 0.46, r * 0.22, 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawPineObstacle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  seed: number,
  timeSeconds: number,
): void {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const r = Math.min(w, h) * 0.4;
  const sway = Math.sin(timeSeconds * 2 + seed) * 2.2;

  ctx.save();
  // Drop shadow
  ctx.fillStyle = 'rgba(12, 32, 18, 0.34)';
  ctx.beginPath();
  ctx.ellipse(cx + 2, cy + r * 0.82, r * 0.85, r * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();

  // Sturdy trunk
  ctx.fillStyle = '#6f4518';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.fillRect(cx - r * 0.2, cy + r * 0.25, r * 0.4, r * 0.56);
  ctx.strokeRect(cx - r * 0.2, cy + r * 0.25, r * 0.4, r * 0.56);

  // 3-tier lush cel-shaded evergreen canopy
  const tiers = [
    { yTop: -r * 0.55, yBot: r * 0.48, halfW: r * 0.94, color: '#1b5e37', tipShift: sway * 0.4 },
    { yTop: -r * 0.86, yBot: r * 0.08, halfW: r * 0.76, color: '#2b7a48', tipShift: sway * 0.7 },
    { yTop: -r * 1.12, yBot: -r * 0.26, halfW: r * 0.54, color: '#409e58', tipShift: sway },
  ];

  for (const tier of tiers) {
    ctx.fillStyle = tier.color;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + tier.tipShift, cy + tier.yTop);
    ctx.lineTo(cx - tier.halfW, cy + tier.yBot);
    ctx.quadraticCurveTo(cx, cy + tier.yBot + r * 0.14, cx + tier.halfW, cy + tier.yBot);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Warm sunlit left highlight edge
    ctx.fillStyle = 'rgba(210, 255, 160, 0.18)';
    ctx.beginPath();
    ctx.moveTo(cx + tier.tipShift, cy + tier.yTop + 2);
    ctx.lineTo(cx - tier.halfW * 0.78, cy + tier.yBot - 2);
    ctx.lineTo(cx - tier.halfW * 0.15, cy + tier.yBot - 2);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

function drawPlacedCryptid(
  ctx: CanvasRenderingContext2D,
  unit: PlacedCryptid,
  tileW: number,
  tileH: number,
  tileSize: number,
  timeSeconds: number,
  isSelected: boolean,
): void {
  const cx = unit.x * tileW;
  const baseY = unit.y * tileH;
  const hover =
    unit.defId === 'mothman'
      ? Math.sin(timeSeconds * 4.5 + unit.anchor.col) * 3.5 - 3
      : Math.sin(timeSeconds * 4 + unit.anchor.col) * 1.5;
  const attackNorm = unit.attackAnimTimer > 0 ? Math.sin((unit.attackAnimTimer / 0.22) * Math.PI) : 0;
  const cy = baseY + hover - attackNorm * 5;
  const r = tileSize * 0.36;

  ctx.save();

  // Golden selection ring
  if (isSelected) {
    ctx.strokeStyle = '#ffe66d';
    ctx.fillStyle = 'rgba(255, 230, 109, 0.18)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(cx, baseY + r * 0.42, r * 1.25, r * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Soft elliptical drop shadow
  ctx.fillStyle = 'rgba(12, 26, 16, 0.3)';
  ctx.beginPath();
  ctx.ellipse(cx, baseY + r * 0.65, r * 0.82, r * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cute sprinting dust puffs when Cavalry is moving!
  if (unit.archetype === 'cavalry' && unit.movePath.length > 0) {
    const puffPhase = (timeSeconds * 8) % 1;
    ctx.fillStyle = `rgba(240, 236, 220, ${0.55 * (1 - puffPhase)})`;
    ctx.beginPath();
    ctx.arc(cx - unit.facing * (r * 0.7 + puffPhase * 8), baseY + r * 0.55, 4 + puffPhase * 4, 0, Math.PI * 2);
    ctx.fill();
  }

  if (unit.defId === 'bigfoot') {
    drawBigfootSprite(ctx, cx, cy, r, timeSeconds + unit.anchor.col, attackNorm, unit.facing);
  } else if (unit.defId === 'mothman') {
    drawMothmanSprite(ctx, cx, cy, r * 0.94, timeSeconds + unit.anchor.row, attackNorm, unit.facing);
  } else {
    drawChupacabraSprite(ctx, cx, cy, r * 0.95, timeSeconds + unit.anchor.col, attackNorm, unit.facing);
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
  const baseY = enemy.y * tileH;
  const waddle = enemy.focusing ? 0 : Math.abs(Math.sin(timeSeconds * 9 + enemy.pathIndex)) * 3.5;
  const tilt = enemy.focusing ? 0 : Math.sin(timeSeconds * 9 + enemy.pathIndex) * 0.08;
  const cy = baseY - waddle;
  const r = tileSize * 0.28;

  ctx.save();

  // Drop shadow
  ctx.fillStyle = 'rgba(12, 24, 15, 0.28)';
  ctx.beginPath();
  ctx.ellipse(cx, baseY + r * 0.82, r * 0.85, r * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);

  // Chunky cartoon shoes
  ctx.fillStyle = '#332b29';
  ctx.beginPath();
  ctx.ellipse(-r * 0.28, r * 0.78, r * 0.24, r * 0.14, 0, 0, Math.PI * 2);
  ctx.ellipse(r * 0.28, r * 0.78, r * 0.24, r * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();

  // Outfit body with crisp cartoon outline
  ctx.fillStyle = enemy.hitFlashTimer > 0 ? '#ffffff' : def.color;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-r * 0.7, -r * 0.18, r * 1.4, r * 0.96, r * 0.42);
  ctx.fill();
  ctx.stroke();

  // Shirt accent stripes / vest detail
  ctx.fillStyle = def.accent;
  ctx.fillRect(-r * 0.35, r * 0.02, r * 0.7, r * 0.24);

  // Expressive head
  ctx.fillStyle = '#ffd6b0';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, -r * 0.46, r * 0.52, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (enemy.defId === 'tourist') {
    // Cool round sunglasses + straw sunhat + selfie stick!
    ctx.fillStyle = '#1d3557';
    ctx.beginPath();
    ctx.arc(-r * 0.18, -r * 0.46, r * 0.14, 0, Math.PI * 2);
    ctx.arc(r * 0.18, -r * 0.46, r * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f4d35e';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.82, r * 0.86, r * 0.25, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -r * 0.86, r * 0.46, Math.PI, 0);
    ctx.fill();
    ctx.stroke();
    // Red ribbon
    ctx.fillStyle = '#e63946';
    ctx.fillRect(-r * 0.44, -r * 0.9, r * 0.88, r * 0.12);

    // Shiny selfie stick + glowing phone screen
    ctx.strokeStyle = '#d9e2ec';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(r * 0.55, r * 0.05);
    ctx.lineTo(r * 1.25, -r * 0.72);
    ctx.stroke();
    ctx.fillStyle = '#222';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.fillRect(r * 1.06, -r * 0.98, r * 0.42, r * 0.32);
    ctx.fillStyle = '#90e0ef';
    ctx.fillRect(r * 1.11, -r * 0.93, r * 0.32, r * 0.22);
  } else if (enemy.defId === 'blogger') {
    // Excited wide eyes + shiny crinkled tinfoil hat + LIVE ring-light phone!
    ctx.fillStyle = '#1b1410';
    ctx.beginPath();
    ctx.arc(-r * 0.16, -r * 0.46, r * 0.09, 0, Math.PI * 2);
    ctx.arc(r * 0.18, -r * 0.46, r * 0.09, 0, Math.PI * 2);
    ctx.fill();

    // Metallic tinfoil cone hat
    const foilGrad = ctx.createLinearGradient(-r * 0.5, -r * 1.3, r * 0.5, -r * 0.7);
    foilGrad.addColorStop(0, '#f8f9fa');
    foilGrad.addColorStop(0.5, '#adb5bd');
    foilGrad.addColorStop(1, '#dee2e6');
    ctx.fillStyle = foilGrad;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-r * 0.52, -r * 0.74);
    ctx.lineTo(0, -r * 1.42);
    ctx.lineTo(r * 0.52, -r * 0.74);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Blinking red LIVE dot
    if (Math.sin(timeSeconds * 12) > 0) {
      ctx.fillStyle = '#ff2a55';
      ctx.beginPath();
      ctx.arc(r * 0.9, -r * 0.45, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Telephoto Birdwatcher: safari bucket hat + massive telephoto zoom lens!
    ctx.fillStyle = '#457b9d';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.82, r * 0.7, r * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-r * 0.44, -r * 1.15, r * 0.88, r * 0.36, [8, 8, 2, 2]);
    ctx.fill();
    ctx.stroke();

    // Giant telephoto lens barrel
    ctx.fillStyle = '#252627';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(r * 0.15, -r * 0.4, r * 1.25, r * 0.48, 4);
    ctx.fill();
    ctx.stroke();
    // Chrome focus ring
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(r * 0.65, -r * 0.4, r * 0.16, r * 0.48);
    // Gleaming glass lens front
    ctx.fillStyle = enemy.focusing ? '#52ff88' : '#74d0ff';
    ctx.beginPath();
    ctx.arc(r * 1.38, -r * 0.16, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();

  // Spinning cartoon stars when slowed by Bigfoot's boulder!
  if (enemy.slowTimer > 0) {
    ctx.fillStyle = '#ffe66d';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    for (let s = 0; s < 3; s++) {
      const ang = timeSeconds * 5 + (s * Math.PI * 2) / 3;
      const sx = cx + Math.cos(ang) * r * 0.72;
      const sy = cy - r * 1.25 + Math.sin(ang) * r * 0.24;
      ctx.beginPath();
      ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Crisp pill-shaped HP Bar
  const barW = tileSize * 0.66;
  const barH = 6;
  const bx = cx - barW / 2;
  const by = cy - r * 1.65;
  const hpRatio = Math.max(0, enemy.hp / enemy.maxHp);

  ctx.fillStyle = 'rgba(12, 16, 14, 0.72)';
  ctx.beginPath();
  ctx.roundRect(bx, by, barW, barH, 3);
  ctx.fill();

  ctx.fillStyle = hpRatio > 0.5 ? '#70e000' : hpRatio > 0.25 ? '#ffbe0b' : '#ff4d6d';
  ctx.beginPath();
  ctx.roundRect(bx + 1, by + 1, Math.max(0, (barW - 2) * hpRatio), barH - 2, 2);
  ctx.fill();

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
  timeSeconds: number,
): void {
  const isUrgent = progress > 0.72;
  const bracketColor = isUrgent ? '#ff4d6d' : '#52ff88';

  ctx.save();
  // Animated laser sightline from telephoto lens
  ctx.strokeStyle = isUrgent ? 'rgba(255, 77, 109, 0.75)' : 'rgba(82, 255, 136, 0.55)';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 5]);
  ctx.lineDashOffset = -timeSeconds * 24;
  ctx.beginPath();
  ctx.moveTo(fromX, fromY);
  ctx.lineTo(targetX, targetY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Tightening camera viewfinder corners
  const boxHalf = tileSize * (0.72 - 0.36 * progress);
  const corner = tileSize * 0.18;
  ctx.strokeStyle = bracketColor;
  ctx.shadowColor = bracketColor;
  ctx.shadowBlur = 8;
  ctx.lineWidth = 3.2;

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

  // Mini circular focus countdown ring
  ctx.shadowBlur = 0;
  ctx.strokeStyle = bracketColor;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(targetX, targetY, tileSize * 0.24, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
  ctx.stroke();

  ctx.restore();
}

function drawAmbientForestLight(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  timeSeconds: number,
): void {
  ctx.save();
  // Warm diagonal sunlit forest shafts
  const sunGrad = ctx.createLinearGradient(0, 0, width * 0.85, height * 0.7);
  sunGrad.addColorStop(0, 'rgba(255, 245, 195, 0.13)');
  sunGrad.addColorStop(0.5, 'rgba(255, 245, 195, 0.03)');
  sunGrad.addColorStop(1, 'rgba(255, 245, 195, 0)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(0, 0, width, height);

  // Drifting golden forest fireflies / sunlit pollen
  for (let i = 0; i < 10; i++) {
    const fx = ((i * 67 + timeSeconds * (8 + (i % 4) * 3)) % (width + 20)) - 10;
    const fy =
      ((i * 83 + Math.sin(timeSeconds * 1.4 + i * 2.1) * 18) % height + height) % height;
    const glow = 0.35 + Math.sin(timeSeconds * 3.2 + i * 1.7) * 0.3;
    ctx.fillStyle = `rgba(255, 246, 168, ${Math.max(0.08, glow)})`;
    ctx.beginPath();
    ctx.arc(fx, fy, 1.8 + (i % 2), 0, Math.PI * 2);
    ctx.fill();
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
  ctx.font = '900 14px "Trebuchet MS", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = 'rgba(16, 16, 14, 0.88)';
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}
