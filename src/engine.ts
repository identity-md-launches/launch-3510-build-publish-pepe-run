/**
 * PEPE RUN local engine: deterministic, fixed 60 ticks per second, seeded.
 *
 * The brief names an upstream engine (game/engine.mjs at commit bddb39f5…) to be used unchanged.
 * That file could not be fetched on the build machine (every network request was refused), so this
 * module is the site's own engine, written to the same contract the brief describes: 60 ticks per
 * second, auto-run, jump, duck, distance in metres, speed, fair obstacles and rapid difficulty.
 * See README.md, "Known gaps". All coordinates are logical screen pixels; y is height above ground.
 */

export const TPS = 60;
export const DT = 1 / TPS;
/** Logical pixels per metre. */
export const PX_PER_M = 12;
export const VIEW_W = 320;
export const VIEW_H = 180;
/** Screen row of the ground line. */
export const GROUND_SCREEN_Y = 156;
/** Screen column of the character's anchor (feet centre). */
export const PLAYER_X = 64;
/** Frame anchor inside a 64x64 character frame. */
export const ANCHOR_X = 32;
export const ANCHOR_Y = 60;

export const START_SPEED = 12; // m/s
export const MAX_SPEED = 34; // m/s
export const SPEED_PER_M = 0.018; // m/s gained per metre run

export const GRAVITY = 0.42; // px/tick^2
export const JUMP_VY = 7.5; // px/tick
export const FAST_FALL = 0.9; // extra px/tick^2 while ducking in the air
export const JUMP_BUFFER_TICKS = 8;
export const INVULN_TICKS = 90;

/** Hitboxes, identical for every skin. */
export const STAND = { w: 20, h: 42 } as const;
export const DUCK = { w: 26, h: 20 } as const;

/** World start distances in metres; the last world stays. */
export const WORLD_STARTS: readonly number[] = [0, 400, 1000];

export type ObstacleKind = "low" | "tall" | "wide" | "air";

/** Native obstacle sizes: the drawn sprite is exactly this rectangle. */
export const OBSTACLE_SIZE: Record<ObstacleKind, { w: number; h: number; y: number }> = {
  low: { w: 18, h: 16, y: 0 },
  tall: { w: 14, h: 28, y: 0 },
  wide: { w: 32, h: 14, y: 0 },
  air: { w: 22, h: 12, y: 26 },
};

export interface Rect { x: number; y: number; w: number; h: number }
export interface Obstacle extends Rect { id: number; kind: ObstacleKind; prevX: number }
export interface Player { y: number; prevY: number; vy: number; onGround: boolean; ducking: boolean }
export interface Input { jump: boolean; duck: boolean }
export type GameEvent = "jump" | "land" | "duck" | "hit" | "life" | "world";

export interface GameOptions { seed: number; extraLives?: number }

export interface GameState {
  tick: number;
  distance: number; // metres
  speed: number; // m/s
  player: Player;
  obstacles: Obstacle[];
  alive: boolean;
  livesLeft: number;
  livesUsed: number;
  invuln: number;
  world: number;
  rng: number;
  nextId: number;
  spawnIn: number; // px of travel until the next obstacle spawns
  jumpBuffer: number;
  jumps: number;
  ducks: number;
}

/** mulberry32 step; returns [value in 0..1, next state]. */
export function rand(state: number): [number, number] {
  let t = (state + 0x6d2b79f5) | 0;
  const next = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, next];
}

export function createGame(opts: GameOptions): GameState {
  return {
    tick: 0,
    distance: 0,
    speed: START_SPEED,
    player: { y: 0, prevY: 0, vy: 0, onGround: true, ducking: false },
    obstacles: [],
    alive: true,
    livesLeft: Math.max(0, Math.min(1, opts.extraLives ?? 0)), // no stacking: at most one
    livesUsed: 0,
    invuln: 0,
    world: 0,
    rng: opts.seed | 0,
    nextId: 1,
    spawnIn: 220,
    jumpBuffer: 0,
    jumps: 0,
    ducks: 0,
  };
}

export function worldAt(distance: number): number {
  let w = 0;
  for (let i = 0; i < WORLD_STARTS.length; i++) if (distance >= WORLD_STARTS[i]!) w = i;
  return w;
}

export function speedAt(distance: number): number {
  return Math.min(MAX_SPEED, START_SPEED + distance * SPEED_PER_M);
}

/** Ticks the character spends in the air on a flat jump. */
export const AIR_TICKS = (2 * JUMP_VY) / GRAVITY;

export function playerRect(p: Player): Rect {
  const box = p.ducking ? DUCK : STAND;
  return { x: PLAYER_X - box.w / 2, y: p.y, w: box.w, h: box.h };
}

export function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function pickKind(s: GameState): ObstacleKind {
  const pool: ObstacleKind[] = ["low", "tall"];
  if (s.distance > 150) pool.push("air");
  if (s.distance > 250) pool.push("wide");
  if (s.distance > 600) pool.push("air", "tall");
  const [r, n] = rand(s.rng);
  s.rng = n;
  return pool[Math.floor(r * pool.length)]!;
}

/**
 * Minimum travel between two obstacles: a full jump at the current speed, a reaction margin,
 * and the obstacle's own width. Gaps are never shorter, so every sequence can be cleared.
 */
export function minGapPx(speedMs: number, w: number): number {
  const pxPerTick = (speedMs * PX_PER_M) / TPS;
  return pxPerTick * (AIR_TICKS + 18) + w + STAND.w;
}

function spawn(s: GameState): void {
  const kind = pickKind(s);
  const size = OBSTACLE_SIZE[kind];
  const x = VIEW_W + 8;
  s.obstacles.push({ id: s.nextId++, kind, x, prevX: x, y: size.y, w: size.w, h: size.h });
  const [r, n] = rand(s.rng);
  s.rng = n;
  // Spread shrinks as the run gets longer: rapid difficulty, never below the fair minimum.
  const spread = 1.5 - Math.min(1, s.distance / 1500) * 1.1;
  s.spawnIn = minGapPx(s.speed, size.w) * (1 + r * spread);
}

/** Advance one tick. Returns the sound/game events that happened this tick. */
export function step(s: GameState, input: Input): GameEvent[] {
  const events: GameEvent[] = [];
  if (!s.alive) return events;
  s.tick++;

  if (input.jump) s.jumpBuffer = JUMP_BUFFER_TICKS;
  else if (s.jumpBuffer > 0) s.jumpBuffer--;

  const p = s.player;
  p.prevY = p.y;
  const wasDucking = p.ducking;
  if (p.onGround && s.jumpBuffer > 0) {
    p.vy = JUMP_VY;
    p.onGround = false;
    p.ducking = false;
    s.jumpBuffer = 0;
    s.jumps++;
    events.push("jump");
  }
  if (!p.onGround) {
    p.vy -= GRAVITY + (input.duck ? FAST_FALL : 0);
    p.y += p.vy;
    if (p.y <= 0) {
      p.y = 0;
      p.vy = 0;
      p.onGround = true;
      events.push("land");
    }
  }
  p.ducking = p.onGround && input.duck;
  if (p.ducking && !wasDucking) {
    s.ducks++;
    events.push("duck");
  }

  s.speed = speedAt(s.distance);
  const pxPerTick = (s.speed * PX_PER_M) / TPS;
  s.distance += s.speed * DT;

  const w = worldAt(s.distance);
  if (w !== s.world) {
    s.world = w;
    events.push("world");
  }

  for (const o of s.obstacles) {
    o.prevX = o.x;
    o.x -= pxPerTick;
  }
  s.obstacles = s.obstacles.filter((o) => o.x + o.w > -16);

  s.spawnIn -= pxPerTick;
  if (s.spawnIn <= 0) spawn(s);

  if (s.invuln > 0) s.invuln--;
  else {
    const me = playerRect(p);
    if (s.obstacles.some((o) => overlaps(me, o))) {
      if (s.livesLeft > 0) {
        // Royal life: distance preserved, nearby obstacles cleared, short grace period.
        s.livesLeft--;
        s.livesUsed++;
        s.invuln = INVULN_TICKS;
        s.obstacles = s.obstacles.filter((o) => o.x > PLAYER_X + 120);
        events.push("life");
      } else {
        s.alive = false;
        events.push("hit");
      }
    }
  }
  return events;
}

/** Score of a run: whole metres. */
export const score = (s: GameState): number => Math.floor(s.distance);
