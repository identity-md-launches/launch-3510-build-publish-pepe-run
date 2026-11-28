// Unit checks for the site's use of the pinned engine and media manifests (node --test).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import {
  BASE_SPEED_MM_S, BUTTON_DUCK, BUTTON_JUMP, TICK_RATE, createRun, playerHitbox, scoreOf, stepRun, type RunState,
} from "../game/engine.mjs";
import { worldAt, worldName } from "../src/world.ts";
import { decodeUint256 } from "../src/wallet.ts";
import type { BgManifest, CharManifest, Cues, ObsManifest } from "../src/media.ts";

const root = new URL("..", import.meta.url);
const read = (p: string) => readFileSync(new URL(p, root));
const manifest = <T>(p: string): T => JSON.parse(read(p).toString("utf8")) as T;

function idleUntilDeath(royal: boolean): RunState {
  let s = createRun(0, royal);
  while (s.alive && s.tick < 100000) s = stepRun(s, 0);
  return s;
}

test("game/engine.mjs is the pinned file, byte for byte", () => {
  const sha = createHash("sha256").update(read("game/engine.mjs")).digest("hex");
  assert.equal(sha, "74dc0e15dc83284b3d7a518866137be0deb1015e67d6fb42357e5fdeb8602485");
});

test("pinned engine units: 60 ticks, 7 m/s start, 32x44 / 32x24 hitboxes for every skin", () => {
  assert.equal(TICK_RATE, 60);
  assert.equal(createRun(0).speedMmPerSec, BASE_SPEED_MM_S);
  assert.equal(BASE_SPEED_MM_S, 7000);
  for (let id = 0; id <= 20; id++) {
    assert.deepEqual(playerHitbox(id, false), { widthPx: 32, widthMm: 640, heightPx: 44 });
    assert.equal(playerHitbox(id, true).heightPx, 24);
  }
});

test("seed 0 with no input dies at 30 m on tick 251 (reviewer reference)", () => {
  const s = idleUntilDeath(false);
  assert.equal(s.deathTick, 251);
  assert.equal(scoreOf(s).distanceM, 30);
});

test("Royal: one save, distance kept, no stacking", () => {
  let s = createRun(0, true);
  assert.equal(s.livesLeft, 1);
  while (s.alive && s.savedAtTick < 0) s = stepRun(s, 0);
  assert.ok(s.alive && s.savedAtTick > 0 && s.livesLeft === 0);
  const kept = s.distanceMm;
  s = stepRun(s, 0);
  assert.ok(s.distanceMm >= kept);
  const end = idleUntilDeath(true);
  assert.ok(!end.alive && end.deathTick > 251);
});

test("held jump mask jumps; duck mask ducks on the ground", () => {
  let s = createRun(1);
  s = stepRun(s, BUTTON_JUMP);
  assert.equal(s.jumps, 1);
  assert.ok(s.airborne);
  let d = createRun(1);
  d = stepRun(d, BUTTON_DUCK);
  assert.ok(d.ducking);
});

test("worlds from backgrounds.json start at 0, 400 and 1000 m; the last world stays", () => {
  const bg = manifest<BgManifest>("media/backgrounds/backgrounds.json");
  assert.deepEqual(bg.worlds.map((w) => w.startDistanceMeters), [0, 400, 1000]);
  assert.equal(worldAt(bg, 0), 0);
  assert.equal(worldAt(bg, 399), 0);
  assert.equal(worldAt(bg, 400), 1);
  assert.equal(worldAt(bg, 999), 1);
  assert.equal(worldAt(bg, 1000), 2);
  assert.equal(worldAt(bg, 50000), 2);
  assert.equal(worldName(bg, 1), "Neon Rooftops");
});

test("character atlas: 22 skins (Classic, 20 premium, Royal), anchor (32, 60)", () => {
  const c = manifest<CharManifest>("media/characters/characters.json");
  assert.deepEqual(c.anchor.x, 32);
  assert.deepEqual(c.anchor.y, 60);
  assert.equal(c.skins.length, 22);
  assert.equal(c.skins.filter((s) => s.tier === "permanent").length, 20);
  assert.equal(c.skins.find((s) => s.id === "royal")?.row, 21);
  for (const n of ["Ninja", "Cyber", "Illuminati", "Dragon", "Skater", "Magma", "Frost", "Phantom", "Diamond", "Tycoon"]) {
    assert.ok(c.skins.some((s) => s.name === n), n);
  }
});

test("obstacle atlas and cue names used by the site exist", () => {
  const o = manifest<ObsManifest>("media/obstacles/obstacles.json");
  assert.deepEqual(o.obstacles.map((x) => [x.id, x.anchor.name]), [["ground_hazard", "bottom-center"], ["overhead_gate", "top-center"]]);
  const cues = manifest<Cues>("media/sfx/cues.json");
  for (const n of ["menu", "jump", "duck", "landing", "milestone", "revive", "death"]) assert.ok(Array.isArray(cues[n]), n);
});

test("balanceOf decoding: exactly one 32-byte word; empty data is an error, not 0", () => {
  assert.equal(decodeUint256("0x" + "0".repeat(64)), 0n);
  assert.equal(decodeUint256("0x" + (10n ** 18n).toString(16).padStart(64, "0")), 10n ** 18n);
  assert.throws(() => decodeUint256("0x"), /0 bytes/);
  assert.throws(() => decodeUint256("0x1234"), /2 bytes/);
  assert.throws(() => decodeUint256(null), /no readable data/);
  assert.throws(() => decodeUint256("0x" + "0".repeat(128)), /64 bytes/);
});
