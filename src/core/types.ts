export type Archetype = 'infantry' | 'ranged' | 'cavalry';

export type ObstacleKind = 'boulder' | 'pine';

export type TileKind = 'grass' | 'path' | 'entrance' | 'exit' | 'obstacle';

export interface GridCoord {
  col: number;
  row: number;
}

export interface ObstacleDef extends GridCoord {
  kind: ObstacleKind;
}

export interface CryptidDef {
  id: string;
  name: string;
  archetype: Archetype;
  badge: string;
  tagline: string;
  cost: number;
  minPathDist: number;
  maxPathDist: number;
  range: number;
  damage: number;
  splashRadius: number;
  attackCooldown: number;
  slowFactor: number;
  slowDuration: number;
  resetsFocus: boolean;
  roamRadius: number;
  moveSpeed: number;
  repositionRadius: number;
  color: string;
  accent: string;
}

export interface EnemyDef {
  id: string;
  name: string;
  tagline: string;
  maxHp: number;
  speed: number;
  reward: number;
  leakClarity: number;
  canFocus: boolean;
  focusInterval: number;
  focusDuration: number;
  focusClarity: number;
  color: string;
  accent: string;
}

export interface WaveSpawnGroup {
  enemyId: string;
  count: number;
  interval: number;
  delay: number;
}

export interface WaveDef {
  waveNumber: number;
  title: string;
  spawns: WaveSpawnGroup[];
}

export interface MapDef {
  id: string;
  name: string;
  cols: number;
  rows: number;
  startingPinecones: number;
  path: GridCoord[];
  obstacles: ObstacleDef[];
  waves: WaveDef[];
}

export interface ClarityTierDef {
  stars: number;
  rating: string;
  bonusPinecones: number;
  rarity: string;
  headlines: string[];
}

export interface HeadlinesData {
  potato: ClarityTierDef;
  blurry: ClarityTierDef;
  tooClose: ClarityTierDef;
  exposed: ClarityTierDef;
}

export interface GridCell {
  col: number;
  row: number;
  kind: TileKind;
  obstacleKind?: ObstacleKind;
  distFromPath: number;
}

export interface GameGrid {
  cols: number;
  rows: number;
  cells: GridCell[][];
  path: GridCoord[];
}

export interface PlacedCryptid {
  uid: string;
  defId: string;
  archetype: Archetype;
  anchor: GridCoord;
  x: number;
  y: number;
  attackTimer: number;
  repositionTimer: number;
  movePath: GridCoord[];
  facing: number; // -1 left, 1 right
  attackAnimTimer: number;
}

export interface ActiveEnemy {
  uid: string;
  defId: string;
  hp: number;
  maxHp: number;
  pathIndex: number;
  pathProgress: number; // 0..1 between path[pathIndex] and path[pathIndex+1]
  x: number;
  y: number;
  slowTimer: number;
  slowFactor: number;
  focusCooldown: number;
  focusing: boolean;
  focusProgress: number;
  focusTargetUid: string | null;
  hitFlashTimer: number;
}

export interface Projectile {
  uid: string;
  kind: 'boulder' | 'beam' | 'claw';
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  x: number;
  y: number;
  progress: number;
  duration: number;
  color: string;
  splashRadius: number;
}

export interface VisualEffect {
  uid: string;
  kind: 'splash' | 'flash' | 'blinded' | 'floating_text' | 'camera_snap';
  x: number;
  y: number;
  text?: string;
  color: string;
  timer: number;
  duration: number;
  radius?: number;
}

export type ClarityTierKey = 'potato' | 'blurry' | 'tooClose' | 'exposed';

export interface PolaroidSummary {
  waveNumber: number;
  waveTitle: string;
  waveClarity: number;
  totalClarity: number;
  tier: ClarityTierKey;
  stars: number;
  rating: string;
  rarity: string;
  headline: string;
  bonusPinecones: number;
  featuredCryptidId: string;
}

export interface PendingSpawn {
  enemyId: string;
  spawnAt: number;
}

export type GamePhase = 'prep' | 'wave' | 'wave_summary' | 'victory' | 'game_over';

export type SoundEventKind =
  | 'boulder'
  | 'beam'
  | 'claw'
  | 'enemy_defeated'
  | 'camera_snap'
  | 'blinded'
  | 'fog_cloud';

export interface GameState {
  map: MapDef;
  grid: GameGrid;
  cryptidDefs: Record<string, CryptidDef>;
  enemyDefs: Record<string, EnemyDef>;
  headlines: HeadlinesData;
  phase: GamePhase;
  waveIndex: number; // 0-based index of current/next wave
  waveElapsed: number;
  pinecones: number;
  clarity: number; // 0..100 overall sanctuary exposure
  waveClarityGained: number; // clarity added during current wave
  fogCooldown: number;
  fogMaxCooldown: number;
  fogActiveTimer: number;
  fogDuration: number;
  cryptids: PlacedCryptid[];
  enemies: ActiveEnemy[];
  pendingSpawns: PendingSpawn[];
  projectiles: Projectile[];
  effects: VisualEffect[];
  lastPolaroid: PolaroidSummary | null;
  polaroidHistory: PolaroidSummary[];
  nextUid: number;
  totalDefeated: number;
  soundEvents: SoundEventKind[];
}
