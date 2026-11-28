/**
 * The six pinned media packs (media/ at bddb39f5…), shipped unchanged under dist/media/.
 * Manifests are fetched at start-up; images decode before the first frame is drawn.
 */

export interface Rect { x: number; y: number; w: number; h: number }

export interface CharSkin {
  row: number;
  id: string;
  name: string;
  tier: "free" | "permanent" | "royal";
  description: string;
  perk?: { extraLives: number; distancePreserved: boolean; stacking: boolean; expires: string; disclosure: string };
  frames: Record<string, Rect>;
}
export interface CharAnim { columns: number[]; frameMs: number[] }
export interface CharManifest {
  cell: { w: number; h: number };
  anchor: { x: number; y: number };
  columns: { col: number; name: string; rect: Rect }[];
  animations: Record<"run" | "duck" | "jumpRise" | "jumpFall", CharAnim>;
  skins: CharSkin[];
}

export type Layer = "far" | "mid" | "near";
export interface BgWorld { id: string; startDistanceMeters: number; cells: Record<Layer, { x: number; y: number; width: number; height: number }> }
export interface BgManifest {
  cellWidth: number;
  cellHeight: number;
  horizonY: number;
  layerOrder: Layer[];
  scrollRatios: Record<Layer, number>;
  worlds: BgWorld[];
}

export interface ObsSprite {
  id: "ground_hazard" | "overhead_gate";
  row: number;
  frameDurationsMs: number[];
  frames: { index: number; cell: Rect }[];
  solidBounds: Rect;
  anchor: { name: "bottom-center" | "top-center"; x: number; y: number };
}
export interface ObsManifest { cell: { w: number; h: number }; obstacles: ObsSprite[] }

/** cue name -> [startMs, endMs), end exclusive. */
export type Cues = Record<string, [number, number]>;

export interface Media {
  chars: CharManifest;
  bg: BgManifest;
  obs: ObsManifest;
  cues: Cues;
  charImg: HTMLImageElement;
  bgImg: HTMLImageElement;
  obsImg: HTMLImageElement;
}

export const MEDIA_URL = {
  chars: "./media/characters/characters.json",
  charImg: "./media/characters/characters.png",
  bg: "./media/backgrounds/backgrounds.json",
  bgImg: "./media/backgrounds/backgrounds.png",
  obs: "./media/obstacles/obstacles.json",
  obsImg: "./media/obstacles/obstacles.png",
  cues: "./media/sfx/cues.json",
  cuesWav: "./media/sfx/cues.wav",
  music: "./media/music/run.ogg",
  logo: "./media/logo/logo.png",
} as const;

async function json<T>(url: string): Promise<T> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return (await r.json()) as T;
}

function image(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`${url}: image failed to load`));
    img.src = url;
  });
}

export async function loadMedia(): Promise<Media> {
  const [chars, bg, obs, cues, charImg, bgImg, obsImg] = await Promise.all([
    json<CharManifest>(MEDIA_URL.chars),
    json<BgManifest>(MEDIA_URL.bg),
    json<ObsManifest>(MEDIA_URL.obs),
    json<Cues>(MEDIA_URL.cues),
    image(MEDIA_URL.charImg),
    image(MEDIA_URL.bgImg),
    image(MEDIA_URL.obsImg),
  ]);
  return { chars, bg, obs, cues, charImg, bgImg, obsImg };
}
