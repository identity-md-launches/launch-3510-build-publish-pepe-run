/**
 * Skins come from the pinned character atlas (media/characters/characters.json + characters.png).
 * Each skin is one atlas row; every cell is drawn with the shared foot anchor (32, 60).
 * The engine gives every skin the same hitbox; only Royal adds its extra life.
 */
import type { CharManifest, Media } from "./media.ts";

export type Tier = "free" | "premium" | "royal";

export interface Skin {
  id: string;
  name: string;
  tier: Tier;
  /** Atlas row from characters.json. */
  row: number;
  blurb: string;
  perk: string;
}

export let SKINS: readonly Skin[] = [];

export function initSkins(m: CharManifest): void {
  SKINS = m.skins
    .slice()
    .sort((a, b) => a.row - b.row)
    .map((s) => ({
      id: s.id,
      name: s.name,
      tier: s.tier === "free" ? "free" : s.tier === "royal" ? "royal" : "premium",
      row: s.row,
      blurb: s.description,
      perk: s.perk?.disclosure ?? "",
    }));
}

export const skinById = (id: string): Skin => SKINS.find((s) => s.id === id) ?? SKINS[0]!;

/** Atlas columns: 0-3 run, 4-5 duck, 6 jump-rise, 7 jump-fall. */
export type Anim = "run" | "duck" | "jumpRise" | "jumpFall";

/**
 * Column for an animation at a given animation clock (ms). The clock already runs faster with speed
 * (main.ts scales it by speed / base speed, capped so a run frame never lasts under 45 ms).
 */
export function column(m: CharManifest, anim: Anim, clockMs: number): number {
  const a = m.animations[anim];
  const total = a.frameMs.reduce((x, y) => x + y, 0);
  if (!total) return a.columns[0]!;
  let t = ((clockMs % total) + total) % total;
  for (let i = 0; i < a.columns.length; i++) {
    t -= a.frameMs[i]!;
    if (t < 0) return a.columns[i]!;
  }
  return a.columns[0]!;
}

/** Draw one atlas cell so the manifest anchor lands on (ax, ay). Native size, never scaled. */
export function drawCharacter(g: CanvasRenderingContext2D, media: Media, skin: Skin, col: number, ax: number, ay: number): void {
  const m = media.chars;
  const { w, h } = m.cell;
  g.drawImage(media.charImg, col * w, skin.row * h, w, h, Math.round(ax - m.anchor.x), Math.round(ay - m.anchor.y), w, h);
}
