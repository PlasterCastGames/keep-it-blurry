import type {
  CryptidDef,
  GameGrid,
  GridCell,
  GridCoord,
  MapDef,
  PlacedCryptid,
} from './types';

export function coordKey(c: GridCoord): string {
  return `${c.col},${c.row}`;
}

export function coordsEqual(a: GridCoord, b: GridCoord): boolean {
  return a.col === b.col && a.row === b.row;
}

export function inBounds(grid: GameGrid, col: number, row: number): boolean {
  return col >= 0 && col < grid.cols && row >= 0 && row < grid.rows;
}

export function getCell(grid: GameGrid, col: number, row: number): GridCell | null {
  if (!inBounds(grid, col, row)) return null;
  return grid.cells[row][col];
}

export function buildGrid(map: MapDef): GameGrid {
  const cells: GridCell[][] = [];
  for (let row = 0; row < map.rows; row++) {
    const rowCells: GridCell[] = [];
    for (let col = 0; col < map.cols; col++) {
      rowCells.push({
        col,
        row,
        kind: 'grass',
        distFromPath: Number.POSITIVE_INFINITY,
      });
    }
    cells.push(rowCells);
  }

  for (let i = 0; i < map.path.length; i++) {
    const p = map.path[i];
    if (p.row >= 0 && p.row < map.rows && p.col >= 0 && p.col < map.cols) {
      cells[p.row][p.col].kind =
        i === 0 ? 'entrance' : i === map.path.length - 1 ? 'exit' : 'path';
    }
  }

  for (const obs of map.obstacles) {
    if (obs.row >= 0 && obs.row < map.rows && obs.col >= 0 && obs.col < map.cols) {
      cells[obs.row][obs.col].kind = 'obstacle';
      cells[obs.row][obs.col].obstacleKind = obs.kind;
    }
  }

  // Compute Manhattan distance from the nearest path tile for every cell
  for (let row = 0; row < map.rows; row++) {
    for (let col = 0; col < map.cols; col++) {
      let minDist = Number.POSITIVE_INFINITY;
      for (const p of map.path) {
        const d = Math.abs(col - p.col) + Math.abs(row - p.row);
        if (d < minDist) minDist = d;
      }
      cells[row][col].distFromPath = minDist;
    }
  }

  return {
    cols: map.cols,
    rows: map.rows,
    cells,
    path: map.path,
  };
}

/**
 * Can a cryptid be anchored/deployed on (col, row)?
 * - Never on obstacles, entrance, or exit.
 * - Never on a tile already anchored by another cryptid.
 * - Infantry must be on the path (distFromPath === 0, kind === 'path').
 * - Ranged & Cavalry must be off-path (kind === 'grass') within [minPathDist, maxPathDist].
 */
export function canPlaceCryptid(
  grid: GameGrid,
  cryptids: PlacedCryptid[],
  def: CryptidDef,
  col: number,
  row: number,
  ignoreUid?: string,
): boolean {
  const cell = getCell(grid, col, row);
  if (!cell) return false;

  if (cell.kind === 'obstacle' || cell.kind === 'entrance' || cell.kind === 'exit') {
    return false;
  }

  if (def.archetype === 'infantry') {
    if (cell.kind !== 'path') return false;
  } else {
    if (cell.kind !== 'grass') return false;
    if (cell.distFromPath < def.minPathDist || cell.distFromPath > def.maxPathDist) {
      return false;
    }
  }

  for (const unit of cryptids) {
    if (ignoreUid && unit.uid === ignoreUid) continue;
    if (unit.anchor.col === col && unit.anchor.row === row) {
      return false;
    }
  }

  return true;
}

export function getValidPlacementTiles(
  grid: GameGrid,
  cryptids: PlacedCryptid[],
  def: CryptidDef,
  ignoreUid?: string,
): GridCoord[] {
  const result: GridCoord[] = [];
  for (let row = 0; row < grid.rows; row++) {
    for (let col = 0; col < grid.cols; col++) {
      if (canPlaceCryptid(grid, cryptids, def, col, row, ignoreUid)) {
        result.push({ col, row });
      }
    }
  }
  return result;
}

/**
 * Walkable tiles for mobile ground Cavalry:
 * Cavalry can traverse grass and path tiles, but NEVER obstacles, entrance, or exit.
 */
export function isCavalryWalkable(grid: GameGrid, col: number, row: number): boolean {
  const cell = getCell(grid, col, row);
  if (!cell) return false;
  return cell.kind === 'grass' || cell.kind === 'path';
}

const CARDINAL_DIRS: GridCoord[] = [
  { col: 1, row: 0 },
  { col: -1, row: 0 },
  { col: 0, row: 1 },
  { col: 0, row: -1 },
];

/**
 * BFS returning all tiles reachable from `origin` within `maxSteps` without passing through obstacles.
 */
export function getReachableTiles(
  grid: GameGrid,
  origin: GridCoord,
  maxSteps: number,
): GridCoord[] {
  if (maxSteps <= 0) return [origin];

  const visited = new Set<string>([coordKey(origin)]);
  const queue: Array<{ coord: GridCoord; dist: number }> = [{ coord: origin, dist: 0 }];
  const reachable: GridCoord[] = [];

  while (queue.length > 0) {
    const current = queue.shift()!;
    reachable.push(current.coord);

    if (current.dist >= maxSteps) continue;

    for (const dir of CARDINAL_DIRS) {
      const nextCol = current.coord.col + dir.col;
      const nextRow = current.coord.row + dir.row;
      const key = `${nextCol},${nextRow}`;
      if (visited.has(key)) continue;
      if (!isCavalryWalkable(grid, nextCol, nextRow)) continue;

      visited.add(key);
      queue.push({ coord: { col: nextCol, row: nextRow }, dist: current.dist + 1 });
    }
  }

  return reachable;
}

/**
 * Valid destination tiles when manually repositioning a Cavalry unit's camp/anchor.
 * Must be reachable within `repositionRadius` around obstacles AND be a valid placement tile.
 */
export function getValidRepositionTiles(
  grid: GameGrid,
  cryptids: PlacedCryptid[],
  unit: PlacedCryptid,
  def: CryptidDef,
): GridCoord[] {
  if (def.archetype !== 'cavalry' || def.repositionRadius <= 0) return [];
  const reachable = getReachableTiles(grid, unit.anchor, def.repositionRadius);
  return reachable.filter(
    (tile) =>
      !coordsEqual(tile, unit.anchor) &&
      canPlaceCryptid(grid, cryptids, def, tile.col, tile.row, unit.uid),
  );
}

/**
 * Shortest grid path between two walkable cells avoiding obstacles (BFS).
 * Returns array of coordinates excluding `start` and including `goal`, or empty if unreachable.
 */
export function findGridPath(
  grid: GameGrid,
  start: GridCoord,
  goal: GridCoord,
): GridCoord[] {
  if (coordsEqual(start, goal)) return [];
  if (!isCavalryWalkable(grid, goal.col, goal.row)) return [];

  const startKey = coordKey(start);
  const goalKey = coordKey(goal);
  const visited = new Set<string>([startKey]);
  const parent = new Map<string, GridCoord>();
  const queue: GridCoord[] = [start];

  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const dir of CARDINAL_DIRS) {
      const next: GridCoord = { col: current.col + dir.col, row: current.row + dir.row };
      const key = coordKey(next);
      if (visited.has(key)) continue;
      if (!isCavalryWalkable(grid, next.col, next.row)) continue;

      visited.add(key);
      parent.set(key, current);

      if (key === goalKey) {
        const path: GridCoord[] = [];
        let cursor: GridCoord | undefined = next;
        while (cursor && coordKey(cursor) !== startKey) {
          path.push(cursor);
          cursor = parent.get(coordKey(cursor));
        }
        path.reverse();
        return path;
      }

      queue.push(next);
    }
  }

  return [];
}
