/** Score card: a 1200x630 PNG drawn on a canvas, shared or downloaded from the device. */
import { frameCanvas,           } from "./skins.js";

export function drawCard(c                   , opts                                                                      )       {
  c.width = 1200; c.height = 630;
  const g = c.getContext("2d") ;
  g.imageSmoothingEnabled = false;
  g.fillStyle = "#07080a"; g.fillRect(0, 0, 1200, 630);
  g.fillStyle = "#0f1a12";
  for (let x = 0; x < 1200; x += 40) g.fillRect(x, 0, 1, 630);
  for (let y = 0; y < 630; y += 40) g.fillRect(0, y, 1200, 1);
  g.fillStyle = "#39ff6a"; g.fillRect(0, 520, 1200, 6);
  g.fillStyle = "#f5c542"; g.fillRect(0, 526, 1200, 2);
  g.drawImage(frameCanvas(opts.skin, "jump"), 790, 60, 384, 384);
  g.fillStyle = "#f2f5ef";
  g.font = "800 96px system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
  g.fillText("PEPE RUN", 72, 150);
  g.fillStyle = "#39ff6a";
  g.font = "700 40px system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
  g.fillText("RUN. SURVIVE. WIN.", 72, 210);
  g.fillStyle = "#f5c542";
  g.font = "800 150px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
  g.fillText(opts.distance === null ? "" : `${opts.distance} m`, 72, 400);
  g.fillStyle = "#c9d1c4";
  g.font = "400 34px system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
  g.fillText(opts.distance === null ? "A free pixel endless runner." : `Free practice run as ${opts.skin.name}, ${opts.world}. Best ${opts.best} m.`, 72, 470);
  g.fillText("peperun.imd.site", 72, 590);
}

export function cardText(distance        , skin      )         {
  return `I ran ${distance} m as ${skin.name} in PEPE RUN free practice. RUN. SURVIVE. WIN. https://peperun.imd.site`;
}
