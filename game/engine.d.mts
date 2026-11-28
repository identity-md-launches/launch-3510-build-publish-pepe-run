// Type declarations for game/engine.mjs (pinned, unchanged, from
// identity-md-launches/goal-3502-build-audit-deploy-pepe@bddb39f58e88db884565d1c0c6ee9106f536a2f4).
// Only the parts the site uses are declared. The engine file itself is never edited.

export type ObstacleKind = "ground_small" | "ground_tall" | "ground_wide" | "overhead";

export interface ObstacleView {
  id: number;
  kind: ObstacleKind;
  xPx: number;
  widthPx: number;
  bottomPx: number;
  heightPx: number;
  xMm: number;
  worldMm: number;
  gapTicks: number;
}

export interface RunState {
  rulesVersion: string;
  seed: number;
  royal: boolean;
  tick: number;
  distanceMm: number;
  distanceRem: number;
  speedMmPerSec: number;
  heightPx: number;
  yQ8: number;
  vyQ8: number;
  airborne: boolean;
  ducking: boolean;
  alive: boolean;
  livesLeft: number;
  prevButtons: number;
  jumpBuffer: number;
  jumps: number;
  savedAtTick: number;
  deathTick: number;
  killedBy: number;
  rngState: number;
  nextSpawnMm: number;
  nextObstacleId: number;
  obstacles: ObstacleView[];
}

export const RULES_VERSION: string;
export const TICK_RATE: number;
export const MM_PER_PX: number;
export const SUBPX: number;
export const BUTTON_JUMP: number;
export const BUTTON_DUCK: number;
export const BASE_SPEED_MM_S: number;
export const MAX_SPEED_MM_S: number;
export const SKIN_COUNT: number;
export const PLAYER_WIDTH_PX: number;
export const PLAYER_STAND_HEIGHT_PX: number;
export const PLAYER_DUCK_HEIGHT_PX: number;
export const OBSTACLE_KINDS: Readonly<Record<ObstacleKind, Readonly<{ widthPx: number; bottomPx: number; heightPx: number; overhead: boolean }>>>;

export function createRun(seed: number, royal?: boolean): RunState;
export function stepRun(state: RunState, buttons: number): RunState;
export function scoreOf(state: RunState): { distanceM: number; distanceMm: number; tick: number; alive: boolean; royalUsed: boolean };
export function playerHitbox(skinId?: number, ducking?: boolean): { widthPx: number; widthMm: number; heightPx: number };
export function speedAt(distanceMm: number): number;
