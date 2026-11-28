/**
 * Skins and character pixel art. Every skin uses the same 64x64 frame, anchored at (32,60),
 * and the same hitboxes from engine.ts: skins change only how the frog looks.
 */
import { ANCHOR_X, ANCHOR_Y, DUCK, STAND } from "./engine.ts";

export type Pose = "run0" | "run1" | "run2" | "run3" | "jump" | "duck" | "dead";
export const POSES: readonly Pose[] = ["run0", "run1", "run2", "run3", "jump", "duck", "dead"];

export type Fx = "none" | "aura" | "sparkle" | "flicker" | "trail" | "pulse" | "cape";
export type Tier = "free" | "premium" | "royal";

export interface Skin {
  id: string;
  name: string;
  tier: Tier;
  /** Row of this skin in the generated sheet (one row per skin, one column per pose). */
  row: number;
  body: string;
  belly: string;
  shade: string;
  mouth: string;
  acc: string; // accessory colour
  acc2: string;
  gear: Gear;
  fx: Fx;
  blurb: string;
}

type Gear =
  | "none" | "band" | "visor" | "eye" | "horns" | "kabuto" | "helmet" | "patch" | "wizard"
  | "viking" | "antenna" | "stitch" | "sheet" | "crack" | "frost" | "shades" | "mohawk"
  | "knight" | "nemes" | "hood" | "stripe" | "crown";

const S = (
  id: string, name: string, tier: Tier, body: string, belly: string, shade: string,
  acc: string, acc2: string, gear: Gear, fx: Fx, blurb: string, mouth = "#2a0f12",
): Omit<Skin, "row"> => ({ id, name, tier, body, belly, shade, mouth, acc, acc2, gear, fx, blurb });

export const SKINS: readonly Skin[] = [
  S("classic", "Classic", "free", "#4caf50", "#c8e6a0", "#2e7d32", "#000", "#000", "none", "none", "The original green runner."),
  S("ninja", "Ninja", "premium", "#3f9a46", "#b9d99a", "#245c29", "#14161a", "#e53935", "band", "trail", "Black mask, red tails that stream behind."),
  S("cyber", "Cyber", "premium", "#2fb96a", "#a7f0c8", "#16774a", "#18f0ff", "#0b3a44", "visor", "flicker", "A scanning cyan visor."),
  S("illuminati", "Illuminati", "premium", "#5aa64e", "#d4e6a8", "#33702c", "#f5c542", "#7a5a10", "eye", "pulse", "A glowing gold pyramid hat."),
  S("dragon", "Dragon", "premium", "#2e8b57", "#e8c070", "#1b5e3a", "#ff7a1a", "#ffd166", "horns", "aura", "Horns and a slow ember aura."),
  S("samurai", "Samurai", "premium", "#4a9b3f", "#cfe3a2", "#2c6424", "#b71c1c", "#f5c542", "kabuto", "trail", "Lacquered helmet with gold crest."),
  S("astronaut", "Astronaut", "premium", "#58b55d", "#d8f0b8", "#357a39", "#e8eef5", "#7fd3ff", "helmet", "sparkle", "A glass bubble helmet with stars."),
  S("pirate", "Pirate", "premium", "#4d9e48", "#d1e5a6", "#2f6a2b", "#1b1b1b", "#c62828", "patch", "none", "Eye patch and a red bandana.", "#3b1410"),
  S("wizard", "Wizard", "premium", "#47a352", "#cbe8a9", "#2a6e33", "#5e35b1", "#f5c542", "wizard", "sparkle", "Starry hat that sheds sparks."),
  S("viking", "Viking", "premium", "#52a447", "#d6e7ab", "#336f2b", "#9e9e9e", "#efe6d0", "viking", "none", "Iron helmet, bone horns."),
  S("robot", "Robot", "premium", "#7c9a86", "#c9d6cd", "#4f6858", "#b0bec5", "#ff1744", "antenna", "flicker", "Plated frog with a blinking antenna."),
  S("zombie", "Zombie", "premium", "#7da35a", "#b8c79a", "#53703a", "#5d4037", "#c62828", "stitch", "pulse", "Stitched up and still running."),
  S("ghost", "Ghost", "premium", "#cfe8d4", "#f4fbf5", "#9fbfa6", "#e6f4ea", "#7c8f80", "sheet", "flicker", "Half here, half not.", "#5c6e60"),
  S("lava", "Lava", "premium", "#3a2a24", "#ff8a3d", "#211612", "#ff5722", "#ffd54f", "crack", "aura", "Cooling rock with molten cracks.", "#ff5722"),
  S("ice", "Ice", "premium", "#7fd3e8", "#e6fbff", "#4aa3bf", "#ffffff", "#bdf3ff", "frost", "sparkle", "Frosted skin that glitters."),
  S("disco", "Disco", "premium", "#6ccf5a", "#e0f5b8", "#3f9033", "#ff4fd8", "#41e0ff", "shades", "pulse", "Mirror shades and colour pulses."),
  S("punk", "Punk", "premium", "#55a84a", "#d3e8a8", "#347029", "#ff2e88", "#1b1b1b", "mohawk", "flicker", "A pink mohawk that flickers."),
  S("knight", "Knight", "premium", "#4c9e47", "#cfe4a5", "#2e6a2a", "#b0bec5", "#e53935", "knight", "trail", "Steel helm with a red plume."),
  S("pharaoh", "Pharaoh", "premium", "#4fa64b", "#d2e8a9", "#307030", "#f5c542", "#1e4fd8", "nemes", "aura", "Striped gold and blue headdress."),
  S("shadow", "Shadow", "premium", "#1c2a20", "#2f4a36", "#0d140f", "#39ff6a", "#0d140f", "hood", "aura", "Dark hood, green eyes, neon haze.", "#39ff6a"),
  S("neon", "Neon", "premium", "#39ff6a", "#d9ffe4", "#12b33d", "#f5c542", "#07080a", "stripe", "pulse", "Pure neon with a gold racing stripe."),
  S("royal", "Royal", "royal", "#4caf50", "#c8e6a0", "#2e7d32", "#f5c542", "#b71c1c", "crown", "cape", "Golden crown and a flowing red cape."),
].map((s, row) => ({ ...s, row }));

export const skinById = (id: string): Skin => SKINS.find((s) => s.id === id) ?? SKINS[0]!;

type G = CanvasRenderingContext2D;
const px = (g: G, c: string, x: number, y: number, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x, y, w, h); };

/** Draws one frame of one skin into a 64x64 context. Art stays inside the pose's hitbox. */
export function drawFrame(g: G, skin: Skin, pose: Pose, t = 0): void {
  const ax = ANCHOR_X, ay = ANCHOR_Y;
  const duck = pose === "duck";
  const box = duck ? DUCK : STAND;
  const L = ax - box.w / 2; // left edge of hitbox in frame
  const T = ay - box.h; // top edge of hitbox in frame
  const outline = "#0b1a0e";

  if (skin.gear === "crown" && !duck) {
    // Cape behind the body, fluttering with t.
    const wave = Math.round(Math.sin(t * 0.25) * 1.5);
    px(g, skin.acc2, L - 1 + wave, T + 18, 5, 18);
    px(g, "#7f1010", L - 1 + wave, T + 33, 5, 3);
  }

  if (duck) {
    // Flattened frog, 26x20.
    px(g, outline, L, T + 6, box.w, 14);
    px(g, skin.body, L + 1, T + 7, box.w - 2, 12);
    px(g, skin.belly, L + 4, T + 13, box.w - 8, 5);
    px(g, skin.shade, L + 1, T + 17, box.w - 2, 2);
    // eyes
    for (const ex of [L + 12, L + 19]) {
      px(g, outline, ex - 1, T, 7, 8);
      px(g, "#ffffff", ex, T + 1, 5, 6);
      px(g, "#111111", ex + 2, T + 3, 2, 3);
    }
    px(g, skin.mouth, L + 16, T + 11, 9, 1);
  } else {
    const legs = pose === "run0" ? [0, 2] : pose === "run1" ? [1, 1] : pose === "run2" ? [2, 0] : pose === "run3" ? [1, 1] : pose === "jump" ? [3, 3] : [0, 0];
    // legs (rows ay-6..ay)
    px(g, outline, L + 3, ay - 6 - legs[0]!, 5, 6 + legs[0]! - (pose === "jump" ? 2 : 0));
    px(g, outline, L + 12, ay - 6 - legs[1]!, 5, 6 + legs[1]! - (pose === "jump" ? 2 : 0));
    px(g, skin.shade, L + 4, ay - 5 - legs[0]!, 3, 4);
    px(g, skin.shade, L + 13, ay - 5 - legs[1]!, 3, 4);
    // body
    px(g, outline, L + 1, T + 18, box.w - 2, 19);
    px(g, skin.body, L + 2, T + 19, box.w - 4, 17);
    px(g, skin.belly, L + 5, T + 23, box.w - 9, 11);
    // arms
    const arm = pose === "run0" || pose === "run2" ? 1 : 0;
    px(g, skin.shade, L + 15, T + 22 + arm, 4, 3);
    // head
    px(g, outline, L, T + 6, box.w, 14);
    px(g, skin.body, L + 1, T + 7, box.w - 2, 12);
    px(g, skin.shade, L + 1, T + 17, box.w - 2, 2);
    // mouth
    px(g, skin.mouth, L + 6, T + 15, 13, 1);
    px(g, skin.mouth, L + 5, T + 14, 1, 1);
    // eyes
    const dead = pose === "dead";
    for (const ex of [L + 1, L + 13]) {
      px(g, outline, ex - 1, T, 8, 9);
      px(g, "#ffffff", ex, T + 1, 6, 7);
      if (dead) {
        px(g, "#111111", ex + 1, T + 2, 1, 1); px(g, "#111111", ex + 5, T + 2, 1, 1);
        px(g, "#111111", ex + 3, T + 4, 1, 1); px(g, "#111111", ex + 1, T + 6, 1, 1); px(g, "#111111", ex + 5, T + 6, 1, 1);
      } else {
        px(g, "#111111", ex + 3, T + 3, 2, 3);
        px(g, "#b71c1c", ex + 1, T + 6, 4, 1);
      }
    }
  }
  drawGear(g, skin, duck, L, T, box.w, t);
}

function drawGear(g: G, s: Skin, duck: boolean, L: number, T: number, W: number, t: number): void {
  const eyeY = duck ? T + 1 : T + 1;
  const a = s.acc, b = s.acc2;
  const blink = Math.floor(t / 20) % 2 === 0;
  switch (s.gear) {
    case "band":
      px(g, a, L, eyeY + 4, W, 3);
      px(g, b, L - 0, eyeY + 7, 3, 2);
      break;
    case "visor":
      px(g, b, L, eyeY + 2, W, 4);
      px(g, a, L + 1 + (Math.floor(t / 4) % (W - 4)), eyeY + 3, 3, 2);
      break;
    case "eye":
      px(g, b, L + Math.floor(W / 2) - 4, eyeY + 1, 8, 1);
      px(g, a, L + Math.floor(W / 2) - 3, eyeY - 0, 6, 1);
      px(g, a, L + Math.floor(W / 2) - 2, eyeY + 2, 4, 3);
      px(g, "#ffffff", L + Math.floor(W / 2) - 1, eyeY + 3, 2, 1);
      break;
    case "horns":
      px(g, a, L, eyeY, 2, 3); px(g, a, L + W - 2, eyeY, 2, 3);
      px(g, b, L + 6, eyeY + 12, 3, 1);
      break;
    case "kabuto":
      px(g, a, L, eyeY, W, 3);
      px(g, b, L + Math.floor(W / 2) - 3, eyeY - 0, 6, 1);
      break;
    case "helmet":
      g.globalAlpha = 0.35; px(g, b, L, eyeY - 0, W, duck ? 19 : 20); g.globalAlpha = 1;
      px(g, a, L, eyeY + (duck ? 18 : 19), W, 2);
      break;
    case "patch":
      px(g, b, L, eyeY, W, 2);
      px(g, a, L + (duck ? 12 : 3), eyeY + 2, 5, 4);
      break;
    case "wizard":
      px(g, a, L + 2, eyeY, W - 4, 2);
      px(g, b, L + Math.floor(W / 2), eyeY, 1, 1);
      break;
    case "viking":
      px(g, a, L + 2, eyeY, W - 4, 3);
      px(g, b, L, eyeY + 1, 2, 2); px(g, b, L + W - 2, eyeY + 1, 2, 2);
      break;
    case "antenna":
      px(g, a, L + Math.floor(W / 2) - 1, eyeY, 2, 4);
      px(g, blink ? b : "#5a0010", L + Math.floor(W / 2) - 1, eyeY, 2, 1);
      px(g, a, L + 1, eyeY + 10, W - 2, 1);
      break;
    case "stitch":
      for (let i = 0; i < 4; i++) px(g, a, L + 4 + i * 3, eyeY + 10, 1, 3);
      px(g, b, L + 3, eyeY + 9, 10, 1);
      break;
    case "sheet":
      g.globalAlpha = 0.45; px(g, a, L, eyeY + 8, W, duck ? 10 : 30); g.globalAlpha = 1;
      break;
    case "crack":
      px(g, blink ? b : a, L + 4, eyeY + 10, 1, 6); px(g, a, L + 5, eyeY + 15, 4, 1);
      px(g, a, L + W - 6, eyeY + 12, 1, 5);
      break;
    case "frost":
      px(g, a, L + 2, eyeY + 9, 2, 1); px(g, b, L + W - 5, eyeY + 11, 2, 1); px(g, a, L + 8, eyeY + 13, 1, 1);
      break;
    case "shades":
      px(g, a, L, eyeY + 2, Math.floor(W / 2) - 1, 4); px(g, b, L + Math.floor(W / 2) + 1, eyeY + 2, Math.floor(W / 2) - 1, 4);
      px(g, "#111111", L, eyeY + 1, W, 1);
      break;
    case "mohawk":
      for (let i = 0; i < 5; i++) px(g, blink && i % 2 ? b : a, L + 6 + i * 2, eyeY + (i % 2), 2, 3 - (i % 2));
      break;
    case "knight":
      px(g, a, L, eyeY, W, 3); px(g, "#37474f", L + 2, eyeY + 4, W - 4, 1);
      px(g, b, L + Math.floor(W / 2) - 1, eyeY, 2, 1);
      break;
    case "nemes":
      for (let i = 0; i < W; i += 2) px(g, i % 4 ? b : a, L + i, eyeY, 2, 3);
      px(g, a, L, eyeY + 3, 2, duck ? 8 : 14); px(g, a, L + W - 2, eyeY + 3, 2, duck ? 8 : 14);
      break;
    case "hood":
      px(g, b, L, eyeY, W, 3); px(g, b, L, eyeY, 2, duck ? 14 : 18); px(g, b, L + W - 2, eyeY, 2, duck ? 14 : 18);
      px(g, a, L + (duck ? 14 : 6), eyeY + 4, 2, 1); px(g, a, L + (duck ? 21 : 15), eyeY + 4, 2, 1);
      break;
    case "stripe":
      px(g, a, L + Math.floor(W / 2) - 1, eyeY + 8, 3, duck ? 10 : 28);
      break;
    case "crown": {
      const cx = L + Math.floor(W / 2);
      const cy = duck ? T + 5 : T + 5;
      px(g, "#7a5a10", cx - 3, cy + 1, 6, 4);
      px(g, a, cx - 2, cy + 2, 4, 2);
      px(g, a, cx - 3, cy, 1, 2); px(g, a, cx - 1, cy - 1, 2, 2); px(g, a, cx + 2, cy, 1, 2);
      px(g, b, cx - 1, cy + 2, 2, 1);
      break;
    }
    default:
      break;
  }
}

/** Cosmetic effect drawn around the frame at its anchor; never part of a hitbox. */
export function drawFx(g: G, skin: Skin, x: number, y: number, t: number, ducking: boolean): void {
  const h = ducking ? DUCK.h : STAND.h;
  const w = ducking ? DUCK.w : STAND.w;
  const left = x - w / 2, top = y - h;
  switch (skin.fx) {
    case "aura": {
      g.globalAlpha = 0.18 + 0.1 * Math.sin(t * 0.1);
      g.fillStyle = skin.acc;
      g.fillRect(left - 2, top - 2, w + 4, h + 4);
      g.globalAlpha = 1;
      break;
    }
    case "sparkle":
      for (let i = 0; i < 3; i++) {
        const k = (t * 0.7 + i * 23) % 40;
        g.fillStyle = i % 2 ? skin.acc2 : "#ffffff";
        g.fillRect(left - 6 - (k % 7), top + ((i * 13 + k) % h), 1, 1);
      }
      break;
    case "flicker":
      if (Math.floor(t / 6) % 5 === 0) { g.globalAlpha = 0.3; g.fillStyle = skin.acc; g.fillRect(left, top, w, h); g.globalAlpha = 1; }
      break;
    case "trail":
      for (let i = 1; i <= 3; i++) {
        g.globalAlpha = 0.25 / i;
        g.fillStyle = skin.acc2;
        g.fillRect(left - 5 * i, top + 6 + ((t + i * 3) % 4), 4, 2);
      }
      g.globalAlpha = 1;
      break;
    case "pulse": {
      const r = (t % 40) / 40;
      g.globalAlpha = 0.4 * (1 - r);
      g.strokeStyle = skin.acc;
      g.strokeRect(left - 1 - r * 6, top - 1 - r * 6, w + 2 + r * 12, h + 2 + r * 12);
      g.globalAlpha = 1;
      break;
    }
    case "cape":
      if (Math.floor(t / 10) % 3 === 0) { g.fillStyle = skin.acc; g.fillRect(left + w / 2 + ((t / 10) % 6) - 3, top - 3, 1, 1); }
      break;
    default:
      break;
  }
}

const cache = new Map<string, HTMLCanvasElement>();
/** One sheet per skin per animation step: rows are skins, columns are poses (64x64 cells). */
export function frameCanvas(skin: Skin, pose: Pose, t = 0): HTMLCanvasElement {
  const animated = skin.gear === "crown" || skin.gear === "visor" || skin.gear === "antenna" || skin.gear === "crack" || skin.gear === "mohawk";
  const step = animated ? Math.floor(t / 4) % 24 : 0;
  const key = `${skin.row}:${pose}:${step}`;
  let c = cache.get(key);
  if (!c) {
    c = document.createElement("canvas");
    c.width = 64; c.height = 64;
    const g = c.getContext("2d")!;
    drawFrame(g, skin, pose, step * 4);
    cache.set(key, c);
  }
  return c;
}
