/** Score card: a 1200x630 PNG drawn on a canvas, shared or downloaded from the device. */
import type { Media } from "./media.ts";
import type { Skin } from "./skins.ts";

/** One finished run, captured when it ends. The card, share text and ranking all read this. */
export interface RunResult { d: number; skin: Skin; world: string; best: number; name: string; royal: boolean }

export function drawCard(c: HTMLCanvasElement, media: Media, r: RunResult): void {
  c.width = 1200; c.height = 630;
  const g = c.getContext("2d")!;
  g.imageSmoothingEnabled = false;
  g.fillStyle = "#07080a"; g.fillRect(0, 0, 1200, 630);
  g.fillStyle = "#0f1a12";
  for (let x = 0; x < 1200; x += 40) g.fillRect(x, 0, 1, 630);
  for (let y = 0; y < 630; y += 40) g.fillRect(0, y, 1200, 1);
  g.fillStyle = "#39ff6a"; g.fillRect(0, 520, 1200, 6);
  g.fillStyle = "#f5c542"; g.fillRect(0, 526, 1200, 2);
  const cell = media.chars.cell;
  // jump-rise column, scaled 6x with nearest-neighbour sampling.
  g.drawImage(media.charImg, 6 * cell.w, r.skin.row * cell.h, cell.w, cell.h, 790, 60, cell.w * 6, cell.h * 6);
  g.fillStyle = "#f2f5ef";
  g.font = "800 96px system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
  g.fillText("PEPE RUN", 72, 150);
  g.fillStyle = "#39ff6a";
  g.font = "700 40px system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
  g.fillText("RUN. SURVIVE. WIN.", 72, 210);
  g.fillStyle = "#f5c542";
  g.font = "800 150px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
  g.fillText(`${r.d} m`, 72, 400);
  g.fillStyle = "#c9d1c4";
  g.font = "400 34px system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
  const who = r.name ? `${r.name} · ` : "";
  g.fillText(`${who}Free practice as ${r.skin.name}${r.royal ? " (Royal life)" : ""}, ${r.world}.`, 72, 455, 1056);
  g.fillText(`Best on this device ${r.best} m.`, 72, 497);
  g.fillText("peperun.imd.site", 72, 590);
}

export function cardText(r: RunResult): string {
  const who = r.name ? `${r.name} ran` : "I ran";
  return `${who} ${r.d} m as ${r.skin.name} in PEPE RUN free practice. RUN. SURVIVE. WIN. https://peperun.imd.site`;
}
