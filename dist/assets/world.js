/**
 * Worlds and obstacles from the pinned media packs, drawn in the engine's own units:
 * 1 logical canvas pixel = 1 engine pixel (20 mm). The engine measures obstacle x from the
 * runner's leading edge and heights up from the ground line.
 */
                                                               
                                                       

export const VIEW_W = 448;
export const VIEW_H = 252;
/** Screen row of the ground line. */
export const GROUND_Y = 220;
/** Screen column of the runner's leading edge (engine x = 0). */
export const FRONT_X = 104;
/** Backgrounds are drawn at 2x so the 128 px cells fill the sky; sprites stay at 1x. */
export const BG_SCALE = 2;

const WORLD_NAMES                         = {
  "lily-marsh": "Lily Marsh",
  "neon-rooftops": "Neon Rooftops",
  "ruined-observatory": "Ruined Observatory",
};
export const worldName = (bg            , i        )         => {
  const id = bg.worlds[i]?.id ?? "";
  return WORLD_NAMES[id] ?? id.replace(/-/g, " ");
};

/** World index for a distance: the last world whose start distance has been reached; the last one stays. */
export function worldAt(bg            , distanceM        )         {
  let w = 0;
  bg.worlds.forEach((world, i) => { if (distanceM >= world.startDistanceMeters) w = i; });
  return w;
}

const skyCache = new Map                ();
function skyColor(media       , wi        )         {
  const hit = skyCache.get(wi);
  if (hit) return hit;
  const cell = media.bg.worlds[wi] .cells.far;
  let color = "#050805";
  try {
    const c = document.createElement("canvas");
    c.width = 1; c.height = 1;
    const g = c.getContext("2d") ;
    g.drawImage(media.bgImg, cell.x + cell.width / 2, cell.y, 1, 1, 0, 0, 1, 1);
    const [r, gr, b] = g.getImageData(0, 0, 1, 1).data;
    color = `rgb(${r} ${gr} ${b})`;
  } catch { /* keep the fallback */ }
  skyCache.set(wi, color);
  return color;
}

/** Parallax layers far, mid, near; cameraPx is world travel in engine pixels. */
export function drawWorld(g                          , media       , wi        , cameraPx        )       {
  const bg = media.bg;
  const world = bg.worlds[wi] ;
  const top = GROUND_Y - bg.horizonY * BG_SCALE;
  g.fillStyle = skyColor(media, wi);
  g.fillRect(0, 0, VIEW_W, Math.max(0, top) + 1);
  for (const layer of bg.layerOrder) {
    const cell = world.cells[layer];
    const w = cell.width * BG_SCALE;
    const off = ((cameraPx * bg.scrollRatios[layer]) % w + w) % w;
    for (let x = -Math.round(off); x < VIEW_W; x += w) {
      g.drawImage(media.bgImg, cell.x, cell.y, cell.width, cell.height, x, top, w, cell.height * BG_SCALE);
    }
  }
  // Ground strip below the shared ground line.
  g.fillStyle = "#050805";
  g.fillRect(0, GROUND_Y, VIEW_W, VIEW_H - GROUND_Y);
  g.fillStyle = "#39ff6a";
  g.fillRect(0, GROUND_Y, VIEW_W, 2);
  g.fillStyle = "#0f3d1a";
  const dash = ((cameraPx % 16) + 16) % 16;
  for (let x = -Math.round(dash); x < VIEW_W; x += 16) g.fillRect(x, GROUND_Y + 8, 8, 2);
}

function spriteFor(media       , kind                      )            {
  const id = kind === "overhead" ? "overhead_gate" : "ground_hazard";
  return media.obs.obstacles.find((o) => o.id === id) ;
}

function frameAt(s           , ms        )         {
  const total = s.frameDurationsMs.reduce((a, b) => a + b, 0);
  let t = ms % total;
  for (let i = 0; i < s.frameDurationsMs.length; i++) { t -= s.frameDurationsMs[i] ; if (t < 0) return i; }
  return 0;
}

/**
 * One obstacle. The engine rectangle is what collides, so it is always drawn (tinted field with a
 * 1 px outline). The atlas cell is drawn at native size with its recorded anchor on that rectangle:
 * ground hazards bottom-centre on the ground, the gate top-centre on the rectangle's top.
 */
export function drawObstacle(g                          , media       , o              , xPx        , ms        )       {
  const left = FRONT_X + xPx;
  if (left > VIEW_W + 40 || left + o.widthPx < -40) return;
  const top = GROUND_Y - o.bottomPx - o.heightPx;
  const overhead = o.kind === "overhead";
  const rx = Math.round(left);
  // Collision field.
  g.fillStyle = overhead ? "rgb(245 197 66 / 0.16)" : "rgb(255 70 110 / 0.18)";
  g.fillRect(rx, top, o.widthPx, o.heightPx);
  g.fillStyle = overhead ? "rgb(245 197 66 / 0.85)" : "rgb(255 110 140 / 0.9)";
  g.fillRect(rx, top, o.widthPx, 1);
  g.fillRect(rx, top + o.heightPx - 1, o.widthPx, 1);
  g.fillRect(rx, top, 1, o.heightPx);
  g.fillRect(rx + o.widthPx - 1, top, 1, o.heightPx);
  // Sprite at native size, anchored to the rectangle.
  const s = spriteFor(media, o.kind);
  const cell = s.frames[frameAt(s, ms)] .cell;
  const cx = left + o.widthPx / 2;
  const ay = s.anchor.name === "top-center" ? top : GROUND_Y - o.bottomPx;
  g.drawImage(media.obsImg, cell.x, cell.y, cell.w, cell.h, Math.round(cx - s.anchor.x), Math.round(ay - s.anchor.y), cell.w, cell.h);
}

/** The runner's engine box (32 x 44 standing, 32 x 24 ducking), outlined faintly. */
export function drawPlayerBox(g                          , widthPx        , heightPx        , liftPx        )       {
  const x = FRONT_X - widthPx;
  const y = Math.round(GROUND_Y - liftPx - heightPx);
  g.fillStyle = "rgb(57 255 106 / 0.45)";
  g.fillRect(x, y, widthPx, 1);
  g.fillRect(x, y + heightPx - 1, widthPx, 1);
  g.fillRect(x, y, 1, heightPx);
  g.fillRect(x + widthPx - 1, y, 1, heightPx);
}
