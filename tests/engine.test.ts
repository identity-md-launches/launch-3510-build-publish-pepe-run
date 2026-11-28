import { test } from "node:test";
import assert from "node:assert/strict";
import {
  AIR_TICKS, DUCK, GRAVITY, JUMP_VY, MAX_SPEED, OBSTACLE_SIZE, PLAYER_X, PX_PER_M, STAND, TPS,
  createGame, minGapPx, score, speedAt, step, worldAt, type GameState, type Input,
} from "../src/engine.ts";

/** A careful player: jumps ground obstacles just in time, ducks under flyers. */
function bot(s: GameState): Input {
  const px = (s.speed * PX_PER_M) / TPS;
  const right = PLAYER_X + STAND.w / 2;
  const left = PLAYER_X - DUCK.w / 2;
  const next = s.obstacles.filter((o) => o.x + o.w > left).sort((a, b) => a.x - b.x)[0];
  if (!next) return { jump: false, duck: false };
  const gap = next.x - right;
  if (next.kind === "air") return { jump: false, duck: gap < px * 6 && s.player.onGround };
  const h = next.h + 1;
  const tUp = (JUMP_VY - Math.sqrt(JUMP_VY * JUMP_VY - 2 * GRAVITY * h)) / GRAVITY;
  return { jump: gap <= px * (tUp + 2) + 1 && gap > -next.w, duck: false };
}

function run(seed: number, maxM: number, opts: { extraLives?: number; idle?: boolean } = {}) {
  const s = createGame({ seed, extraLives: opts.extraLives ?? 0 });
  while (s.alive && s.distance < maxM) step(s, opts.idle ? { jump: false, duck: false } : bot(s));
  return s;
}

test("60 ticks per second and constants", () => {
  assert.equal(TPS, 60);
  assert.ok(AIR_TICKS > 30);
});

test("deterministic: same seed and inputs give the same run", () => {
  const a = run(1234, 800), b = run(1234, 800);
  assert.equal(a.tick, b.tick);
  assert.equal(a.distance, b.distance);
  assert.deepEqual(a.obstacles, b.obstacles);
});

test("a collision ends the run with a score", () => {
  const s = run(7, 10_000, { idle: true });
  assert.equal(s.alive, false);
  assert.ok(score(s) > 0);
  assert.equal(step(s, { jump: true, duck: false }).length, 0, "a dead run does not advance");
});

test("fair obstacles: a careful player clears 1500 m on 20 seeds", () => {
  for (let seed = 1; seed <= 20; seed++) {
    const s = run(seed, 1500);
    assert.ok(s.alive, `seed ${seed} died at ${score(s)} m`);
  }
});

test("spawn gaps never go below the jumpable minimum", () => {
  for (const seed of [99, 5, 42]) {
    const s = createGame({ seed });
    let lastId = 0, travel = 0, need = 0, seen = 0;
    while (s.alive && s.distance < 2500) {
      const px = (speedAt(s.distance) * PX_PER_M) / TPS;
      step(s, bot(s));
      travel += px;
      const last = s.obstacles[s.obstacles.length - 1];
      if (last && last.id !== lastId) {
        if (lastId) { assert.ok(travel >= need * 0.97, `seed ${seed}: gap ${travel.toFixed(1)} < ${need.toFixed(1)} at ${score(s)} m`); seen++; }
        lastId = last.id; travel = 0; need = minGapPx(s.speed, last.w);
      }
    }
    assert.ok(seen > 20, `seed ${seed}: only ${seen} gaps`);
  }
});

test("duck passes under a flyer, standing hits it", () => {
  const air = OBSTACLE_SIZE.air;
  for (const duck of [true, false]) {
    const s = createGame({ seed: 1 });
    s.spawnIn = 1e9;
    s.obstacles.push({ id: 1, kind: "air", x: PLAYER_X - 5, prevX: PLAYER_X - 5, y: air.y, w: air.w, h: air.h });
    step(s, { jump: false, duck });
    assert.equal(s.alive, duck);
  }
});

test("jump: rises, lands, and is ignored mid-air", () => {
  const s = createGame({ seed: 3 });
  s.spawnIn = 1e9;
  assert.deepEqual(step(s, { jump: true, duck: false }), ["jump"]);
  assert.ok(s.player.y > 0);
  step(s, { jump: true, duck: false });
  assert.equal(s.jumps, 1);
  let landed = false;
  for (let i = 0; i < 80 && !landed; i++) landed = step(s, { jump: false, duck: false }).includes("land");
  assert.ok(landed);
  assert.equal(s.player.y, 0);
});

test("worlds start at 0, 400 and 1000 m and the last world stays", () => {
  assert.deepEqual([0, 399.9, 400, 999.9, 1000, 50_000].map(worldAt), [0, 0, 1, 1, 2, 2]);
});

test("difficulty: speed rises with distance and caps", () => {
  assert.equal(speedAt(0), 12);
  assert.ok(speedAt(500) > speedAt(100));
  assert.equal(speedAt(1e6), MAX_SPEED);
});

test("Royal life: one extra life, distance kept, no stacking", () => {
  const clamp = createGame({ seed: 1, extraLives: 5 });
  assert.equal(clamp.livesLeft, 1);
  const s = run(11, 10_000, { idle: true, extraLives: 1 });
  assert.equal(s.alive, false);
  assert.equal(s.livesUsed, 1);
  const plain = run(11, 10_000, { idle: true });
  assert.ok(s.distance > plain.distance, "the life let the run continue");
});

test("hitboxes do not depend on the skin", () => {
  assert.deepEqual(STAND, { w: 20, h: 42 });
  assert.deepEqual(DUCK, { w: 26, h: 20 });
});
