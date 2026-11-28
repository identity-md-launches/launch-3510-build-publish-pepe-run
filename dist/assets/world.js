/**
 * Worlds, parallax backgrounds and obstacle art. World choice follows engine.WORLD_STARTS
 * (0, 400, 1000 m; the last world stays). Each obstacle sprite is generated at exactly the
 * engine's collision size and drawn 1:1 on that rectangle, never stretched.
 */
import { GROUND_SCREEN_Y, OBSTACLE_SIZE, VIEW_H, VIEW_W, WORLD_STARTS,                                  } from "./engine.js";

                        
               
                
                        
              
              
               
                 
                    
                   
                     
 

export const WORLDS                   = [
  { name: "Swamp Sprint", start: WORLD_STARTS[0] , sky: ["#050807", "#0e1f14"], far: "#10261a", mid: "#173823", glow: "#39ff6a", ground: "#13251a", groundTop: "#2f6b3a", obstacle: "#6d4c2f", obstacleHi: "#a77b4d" },
  { name: "Neon City", start: WORLD_STARTS[1] , sky: ["#04040a", "#120c22"], far: "#141228", mid: "#1d1838", glow: "#39ff6a", ground: "#121018", groundTop: "#39ff6a", obstacle: "#2a2f3a", obstacleHi: "#39ff6a" },
  { name: "Gold Vault", start: WORLD_STARTS[2] , sky: ["#070500", "#1f1606"], far: "#2a1e08", mid: "#3a2a0c", glow: "#f5c542", ground: "#1a1206", groundTop: "#f5c542", obstacle: "#7a5a10", obstacleHi: "#f5c542" },
];

                                  
const mk = (w        , h        )                         => {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  return [c, c.getContext("2d") ];
};

/** Deterministic pseudo-random for art placement. */
const hash = (n        ) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };

const layers = new Map                           ();
function layer(wi        , kind               )                    {
  const key = `${wi}:${kind}`;
  const hit = layers.get(key);
  if (hit) return hit;
  const w = WORLDS[wi] ;
  const [c, g] = mk(VIEW_W, VIEW_H);
  if (kind === "far") {
    for (let i = 0; i < 18; i++) {
      const x = Math.floor(hash(i + wi * 50) * VIEW_W);
      const y = Math.floor(hash(i * 3 + wi) * 70);
      g.fillStyle = i % 3 ? "#2a3a30" : w.glow;
      g.fillRect(x, y, 1, 1);
    }
    g.fillStyle = w.far;
    for (let x = 0; x < VIEW_W; x += 16) {
      const h = wi === 1 ? 40 + Math.floor(hash(x) * 50) : wi === 2 ? 50 + (x % 64 === 0 ? 30 : 0) : 26 + Math.floor(hash(x + 9) * 20);
      g.fillRect(x, GROUND_SCREEN_Y - h, wi === 2 && x % 64 !== 0 ? 16 : 15, h);
    }
  } else {
    for (let x = 0; x < VIEW_W; x += 24) {
      const h = wi === 1 ? 30 + Math.floor(hash(x + 77) * 40) : wi === 2 ? 22 : 12 + Math.floor(hash(x + 3) * 18);
      g.fillStyle = w.mid;
      if (wi === 0) {
        g.fillRect(x + 6, GROUND_SCREEN_Y - h, 2, h);
        g.fillRect(x + 12, GROUND_SCREEN_Y - h + 6, 2, h - 6);
        g.fillStyle = "#24502f"; g.fillRect(x + 5, GROUND_SCREEN_Y - h, 4, 3);
      } else if (wi === 1) {
        g.fillRect(x, GROUND_SCREEN_Y - h, 20, h);
        for (let y = GROUND_SCREEN_Y - h + 4; y < GROUND_SCREEN_Y - 4; y += 6)
          for (let k = 3; k < 18; k += 5) if (hash(x * y + k) > 0.55) { g.fillStyle = hash(k + y) > 0.8 ? "#f5c542" : "#2bd65a"; g.fillRect(x + k, y, 2, 2); g.fillStyle = w.mid; }
      } else {
        g.fillRect(x + 4, GROUND_SCREEN_Y - h, 6, h);
        g.fillStyle = "#5a4310"; g.fillRect(x + 3, GROUND_SCREEN_Y - h, 8, 2);
        if (hash(x) > 0.5) { g.fillStyle = "#f5c542"; g.fillRect(x + 15, GROUND_SCREEN_Y - 6 - Math.floor(hash(x + 1) * 20), 3, 3); }
      }
    }
  }
  layers.set(key, c);
  return c;
}

/** Draws sky, two parallax layers and the ground for world `wi`, scrolled by `travel` pixels. */
export function drawWorld(g   , wi        , travel        )       {
  const w = WORLDS[wi] ;
  const sky = g.createLinearGradient(0, 0, 0, GROUND_SCREEN_Y);
  sky.addColorStop(0, w.sky[0]);
  sky.addColorStop(1, w.sky[1]);
  g.fillStyle = sky;
  g.fillRect(0, 0, VIEW_W, VIEW_H);
  for (const [kind, factor] of [["far", 0.15], ["mid", 0.45]]         ) {
    const img = layer(wi, kind);
    const off = Math.floor((travel * factor) % VIEW_W);
    g.drawImage(img, -off, 0);
    g.drawImage(img, VIEW_W - off, 0);
  }
  g.fillStyle = w.ground;
  g.fillRect(0, GROUND_SCREEN_Y, VIEW_W, VIEW_H - GROUND_SCREEN_Y);
  g.fillStyle = w.groundTop;
  g.fillRect(0, GROUND_SCREEN_Y, VIEW_W, 1);
  const off = Math.floor(travel % 16);
  g.fillStyle = w.mid;
  for (let x = -off; x < VIEW_W; x += 16) g.fillRect(x, GROUND_SCREEN_Y + 6, 6, 2);
  for (let x = -Math.floor(travel % 40); x < VIEW_W; x += 40) g.fillRect(x + 20, GROUND_SCREEN_Y + 14, 10, 1);
}

const sprites = new Map                           ();
/** Obstacle sprite at its native (collision) size. */
export function obstacleSprite(wi        , kind              )                    {
  const key = `${wi}:${kind}`;
  const hit = sprites.get(key);
  if (hit) return hit;
  const { w, h } = OBSTACLE_SIZE[kind];
  const W = WORLDS[wi] ;
  const [c, g] = mk(w, h);
  const o = "#050505";
  g.fillStyle = o; g.fillRect(0, 0, w, h);
  g.fillStyle = W.obstacle; g.fillRect(1, 1, w - 2, h - 2);
  g.fillStyle = W.obstacleHi;
  if (kind === "air") {
    // a flyer: wings out, eye forward
    g.fillRect(1, 1, w - 2, 2);
    g.fillRect(3, 5, 4, 1); g.fillRect(w - 7, 5, 4, 1);
    g.fillStyle = "#ff3b3b"; g.fillRect(2, 6, 2, 2);
  } else if (kind === "tall") {
    g.fillRect(1, 1, w - 2, 2);
    for (let y = 6; y < h - 2; y += 6) g.fillRect(2, y, w - 4, 1);
  } else if (kind === "wide") {
    g.fillRect(1, 1, w - 2, 2);
    for (let x = 4; x < w - 2; x += 7) g.fillRect(x, 4, 2, h - 6);
  } else {
    g.fillRect(1, 1, w - 2, 2);
    g.fillRect(4, 6, 3, 3); g.fillRect(w - 8, 8, 3, 3);
  }
  sprites.set(key, c);
  return c;
}

/** Draws an obstacle with its sprite on its collision rectangle (1:1, no scaling). */
export function drawObstacle(g   , wi        , o          , x        )       {
  const img = obstacleSprite(wi, o.kind);
  g.drawImage(img, Math.round(x), GROUND_SCREEN_Y - o.y - o.h);
}
